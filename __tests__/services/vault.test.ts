import {
  createVaultBlob,
  decryptJson,
  encryptJson,
  openVaultBlob,
  VaultError,
  fromBase64,
  toBase64,
} from '../../services/memory/vault';

// Real XChaCha20-Poly1305 + scrypt (expo-crypto is mocked with Node's RNG).
describe('memory vault encryption', () => {
  it('round-trips a value with the memory key', () => {
    const key = new Uint8Array(32).fill(7);
    const blob = encryptJson(key, { text: 'Leo is allergic to peanuts 🥜' });
    expect(blob.ciphertext).not.toContain('peanuts');
    expect(decryptJson(key, blob)).toEqual({ text: 'Leo is allergic to peanuts 🥜' });
  });

  it('uses a fresh nonce every time', () => {
    const key = new Uint8Array(32).fill(1);
    expect(encryptJson(key, 'x').nonce).not.toBe(encryptJson(key, 'x').nonce);
  });

  it('rejects tampered data and the wrong key', () => {
    const key = new Uint8Array(32).fill(2);
    const blob = encryptJson(key, 'secret');
    const bytes = fromBase64(blob.ciphertext);
    bytes[0] ^= 1;
    expect(() => decryptJson(key, { ...blob, ciphertext: toBase64(bytes) })).toThrow();
    expect(() => decryptJson(new Uint8Array(32).fill(3), blob)).toThrow();
  });

  it('wraps the key with the passphrase, and only that passphrase opens it', async () => {
    const { blob, key } = await createVaultBlob('correct horse battery');
    expect(blob.kdf).toMatch(/^scrypt:N=\d+,r=8,p=1$/);
    expect(blob.wrappedKey).not.toBe(toBase64(key));
    await expect(openVaultBlob('correct horse battery', blob)).resolves.toEqual(key);
    await expect(openVaultBlob('wrong passphrase', blob)).rejects.toBeInstanceOf(VaultError);
  }, 30000);
});
