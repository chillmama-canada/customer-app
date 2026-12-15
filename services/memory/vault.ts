// End-to-end encryption for the customer's memory and chat history
// (OPEN-QUESTIONS.md, decided 2026-12-13).
//
// - A random 256-bit memory key is made on the phone.
// - It is "wrapped" (encrypted) with a key derived from the customer's memory
//   passphrase (scrypt), and only the wrapped form goes to the server — so
//   the server, and anyone at Chillmama, can never read it.
// - Memories and chat messages are encrypted with XChaCha20-Poly1305 before
//   they leave the phone.
// - On a new phone the passphrase unwraps the key again. A forgotten
//   passphrase can't be recovered by anyone; the customer can only wipe the
//   memory and start fresh.
// The unlocked key is kept in the phone's secure storage (Keystore-backed)
// and removed on logout.
import * as SecureStore from 'expo-secure-store';
import { getRandomBytes } from 'expo-crypto';
import { xchacha20poly1305 } from '@noble/ciphers/chacha';
import { bytesToUtf8, utf8ToBytes } from '@noble/ciphers/utils';
import { scryptAsync } from '@noble/hashes/scrypt';
import { api } from '../api';
import { friendlyErrorMessage } from '../apiError';

// N=2^15 costs ~32 MB and a second or two on a phone: slow enough to make
// guessing a passphrase expensive, fast enough to unlock once per install.
const KDF = { N: 2 ** 15, r: 8, p: 1, dkLen: 32 };
const KDF_LABEL = `scrypt:N=${KDF.N},r=${KDF.r},p=${KDF.p}`;
export const MIN_PASSPHRASE_LENGTH = 8;

export class VaultError extends Error {}

export interface VaultBlob {
  kdf: string;
  salt: string;
  wrappedKey: string;
  wrapNonce: string;
}

export interface EncryptedBlob {
  ciphertext: string;
  nonce: string;
}

// ── base64 / text helpers (Hermes and Node both have atob/btoa) ──────────
export function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

export function fromBase64(text: string): Uint8Array {
  const binary = atob(text);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

export function randomId(prefix: string): string {
  const hex = Array.from(getRandomBytes(12), (b) => b.toString(16).padStart(2, '0')).join('');
  return `${prefix}_${hex}`;
}

// ── encrypt / decrypt with the memory key ─────────────────────────────────
export function encryptJson(key: Uint8Array, value: unknown): EncryptedBlob {
  const nonce = getRandomBytes(24);
  const ciphertext = xchacha20poly1305(key, nonce).encrypt(utf8ToBytes(JSON.stringify(value)));
  return { ciphertext: toBase64(ciphertext), nonce: toBase64(nonce) };
}

// Throws if the data was tampered with or made with another key.
export function decryptJson<T>(key: Uint8Array, blob: EncryptedBlob): T {
  const plain = xchacha20poly1305(key, fromBase64(blob.nonce)).decrypt(fromBase64(blob.ciphertext));
  return JSON.parse(bytesToUtf8(plain)) as T;
}

// ── key wrapping ──────────────────────────────────────────────────────────
function parseKdf(label: string) {
  const m = /^scrypt:N=(\d+),r=(\d+),p=(\d+)$/.exec(label);
  if (!m) throw new VaultError('This memory was locked with a newer app version. Please update the app.');
  return { N: Number(m[1]), r: Number(m[2]), p: Number(m[3]), dkLen: 32 };
}

async function deriveWrappingKey(passphrase: string, salt: Uint8Array, kdfLabel: string): Promise<Uint8Array> {
  return scryptAsync(utf8ToBytes(passphrase.normalize('NFKC')), salt, { ...parseKdf(kdfLabel), asyncTick: 50 });
}

export async function createVaultBlob(passphrase: string): Promise<{ blob: VaultBlob; key: Uint8Array }> {
  const key = getRandomBytes(32);
  const salt = getRandomBytes(16);
  const wrapNonce = getRandomBytes(24);
  const kek = await deriveWrappingKey(passphrase, salt, KDF_LABEL);
  const wrapped = xchacha20poly1305(kek, wrapNonce).encrypt(key);
  return {
    key,
    blob: { kdf: KDF_LABEL, salt: toBase64(salt), wrappedKey: toBase64(wrapped), wrapNonce: toBase64(wrapNonce) },
  };
}

export async function openVaultBlob(passphrase: string, blob: VaultBlob): Promise<Uint8Array> {
  const kek = await deriveWrappingKey(passphrase, fromBase64(blob.salt), blob.kdf);
  try {
    return xchacha20poly1305(kek, fromBase64(blob.wrapNonce)).decrypt(fromBase64(blob.wrappedKey));
  } catch {
    throw new VaultError("That passphrase doesn't match. Please try again.");
  }
}

// ── on-device key storage ─────────────────────────────────────────────────
const keyName = (customerId: string) => `chillmama_memory_key_${customerId.replace(/[^A-Za-z0-9._-]/g, '')}`;
const memoryKeys = new Map<string, Uint8Array>();

export async function getUnlockedKey(customerId: string): Promise<Uint8Array | null> {
  const cached = memoryKeys.get(customerId);
  if (cached) return cached;
  try {
    const stored = await SecureStore.getItemAsync(keyName(customerId));
    if (!stored) return null;
    const key = fromBase64(stored);
    memoryKeys.set(customerId, key);
    return key;
  } catch {
    return null;
  }
}

async function rememberKey(customerId: string, key: Uint8Array): Promise<void> {
  memoryKeys.set(customerId, key);
  await SecureStore.setItemAsync(keyName(customerId), toBase64(key)).catch(() => {});
}

export async function forgetKey(customerId: string): Promise<void> {
  memoryKeys.delete(customerId);
  await SecureStore.deleteItemAsync(keyName(customerId)).catch(() => {});
}

// ── server calls ──────────────────────────────────────────────────────────
interface Body<T> {
  data: T;
}

export async function fetchVault(): Promise<VaultBlob | null> {
  try {
    const res = await api.get<Body<VaultBlob | null>>('/api/mobile/memory/vault');
    return res.data.data;
  } catch (err) {
    throw new VaultError(friendlyErrorMessage(err));
  }
}

// First-time setup: creates the key, stores the wrapped form on the server.
export async function setUpVault(customerId: string, passphrase: string): Promise<void> {
  if (passphrase.length < MIN_PASSPHRASE_LENGTH) {
    throw new VaultError(`Use at least ${MIN_PASSPHRASE_LENGTH} characters.`);
  }
  const { blob, key } = await createVaultBlob(passphrase);
  try {
    await api.put('/api/mobile/memory/vault', blob);
  } catch (err) {
    throw new VaultError(friendlyErrorMessage(err));
  }
  await rememberKey(customerId, key);
}

export async function unlockVault(customerId: string, passphrase: string): Promise<void> {
  const blob = await fetchVault();
  if (!blob) throw new VaultError("Private memory isn't set up yet.");
  const key = await openVaultBlob(passphrase, blob);
  await rememberKey(customerId, key);
}

// Deletes the key, every memory and all chat history — on the server and here.
export async function deleteAllMemory(customerId: string): Promise<void> {
  try {
    await api.delete('/api/mobile/memory');
  } catch (err) {
    throw new VaultError(friendlyErrorMessage(err));
  }
  await forgetKey(customerId);
}
