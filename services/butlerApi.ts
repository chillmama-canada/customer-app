// ChillChat back-end calls: this login's conversation (each login/device has
// its own, so concurrent logins never mix), its end-to-end encrypted message
// history, server-written Butler notices (reminders), and the AI reply.
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { isAxiosError } from 'axios';
import { api } from './api';
import { friendlyErrorMessage } from './apiError';
import { decryptJson, encryptJson, randomId, type EncryptedBlob } from './memory/vault';

interface Body<T> {
  data: T;
}

export class ButlerApiError extends Error {}

// ── conversation per login ───────────────────────────────────────────────
const conversationKey = (customerId: string) =>
  `chillmama_conversation_${customerId.replace(/[^A-Za-z0-9._-]/g, '')}`;

function deviceLabel(): string {
  const model = (Platform.constants as { Model?: string } | undefined)?.Model;
  return [Platform.OS === 'ios' ? 'iPhone' : 'Android', model].filter(Boolean).join(' ').slice(0, 100);
}

export async function getOrCreateConversation(customerId: string): Promise<string> {
  const existing = await SecureStore.getItemAsync(conversationKey(customerId)).catch(() => null);
  if (existing) return existing;
  try {
    const res = await api.post<Body<{ id: string }>>('/api/mobile/chat/conversations', { deviceLabel: deviceLabel() });
    await SecureStore.setItemAsync(conversationKey(customerId), res.data.data.id).catch(() => {});
    return res.data.data.id;
  } catch (err) {
    throw new ButlerApiError(friendlyErrorMessage(err));
  }
}

// Logging out ends this login's conversation; the next login starts a new one.
export async function forgetConversation(customerId: string): Promise<void> {
  await SecureStore.deleteItemAsync(conversationKey(customerId)).catch(() => {});
}

// ── encrypted chat history ───────────────────────────────────────────────
export interface StoredChatLine {
  role: 'user' | 'assistant';
  text: string;
  at: string;
}

export async function loadHistory(key: Uint8Array, conversationId: string): Promise<StoredChatLine[]> {
  try {
    const res = await api.get<Body<Array<EncryptedBlob & { id: string }>>>(
      `/api/mobile/chat/conversations/${conversationId}/records?limit=60`
    );
    const lines: StoredChatLine[] = [];
    for (const r of res.data.data) {
      try {
        lines.push(decryptJson<StoredChatLine>(key, r));
      } catch {
        // made with an older key — skip
      }
    }
    return lines;
  } catch (err) {
    // A conversation deleted by "delete all memory" — start a new one.
    if (isAxiosError(err) && err.response?.status === 404) return [];
    throw new ButlerApiError(friendlyErrorMessage(err));
  }
}

export async function appendHistory(key: Uint8Array, conversationId: string, lines: StoredChatLine[]): Promise<void> {
  if (lines.length === 0) return;
  const records = lines.map((line) => ({ id: randomId('chat'), ...encryptJson(key, line) }));
  await api.post(`/api/mobile/chat/conversations/${conversationId}/records`, { records });
}

// ── Butler notices (reminders written by the server) ─────────────────────
export interface ButlerNotice {
  id: string;
  kind: string;
  bookingId: string | null;
  text: string;
  createdAt: string;
}

export async function getNotices(): Promise<ButlerNotice[]> {
  const res = await api.get<Body<ButlerNotice[]>>('/api/mobile/butler/notices');
  return res.data.data;
}

export async function markNoticesRead(ids: string[]): Promise<void> {
  if (ids.length) await api.post('/api/mobile/butler/notices', { ids });
}

// ── AI reply ──────────────────────────────────────────────────────────────
export interface MemoryProposal {
  subject: string;
  relation: string;
  value: string;
  category: string;
}

export interface ButlerReply {
  reply: string;
  memoryProposals: MemoryProposal[];
}

export interface ChatReplyInput {
  conversationId: string;
  message: string;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  memory: string[];
}

// null = the AI server isn't available (not configured or unreachable), so
// the app should fall back to its scripted Butler.
export async function chatReply(input: ChatReplyInput): Promise<ButlerReply | null> {
  try {
    const res = await api.post<Body<ButlerReply>>('/api/mobile/chat/reply', input, { timeout: 70000 });
    return res.data.data;
  } catch (err) {
    if (isAxiosError(err) && err.response?.status === 503) return null;
    throw new ButlerApiError(friendlyErrorMessage(err));
  }
}
