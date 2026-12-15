// The customer's knowledge map (OPEN-QUESTIONS.md, decided 2026-12-13): a
// small graph of facts — subject → relation → value, e.g.
//   "customer" → "prefers" → "Cantonese-speaking helpers"
//   "son Leo"  → "is allergic to" → "peanuts"
// Each fact is encrypted on the phone and stored as its own record (so one
// can be forgotten without touching the rest). Search happens here on the
// phone, because the server only ever holds ciphertext.
//
// Strictly per customer: facts are only ever loaded for, and sent with, the
// signed-in customer's own requests.
import { api } from '../api';
import { friendlyErrorMessage } from '../apiError';
import { decryptJson, encryptJson, randomId, type EncryptedBlob } from './vault';

export const MEMORY_CATEGORIES = [
  'language',
  'location',
  'household',
  'diet',
  'schedule',
  'helper',
  'service',
  'other',
] as const;
export type MemoryCategory = (typeof MEMORY_CATEGORIES)[number];

export const CATEGORY_LABELS: Record<MemoryCategory, string> = {
  language: 'Language',
  location: 'Home & location',
  household: 'Family & household',
  diet: 'Food & diet',
  schedule: 'Schedule',
  helper: 'Helpers',
  service: 'Services',
  other: 'Other',
};

export interface MemoryFact {
  id: string;
  subject: string;
  relation: string;
  value: string;
  category: MemoryCategory;
  createdAt: string;
  source: 'chat' | 'booking';
}

export type NewFact = Pick<MemoryFact, 'subject' | 'relation' | 'value' | 'category'> & {
  source?: MemoryFact['source'];
};

export class MemoryError extends Error {}

interface Body<T> {
  data: T;
}

export function factText(f: Pick<MemoryFact, 'subject' | 'relation' | 'value'>): string {
  const subject = f.subject.toLowerCase() === 'customer' ? 'You' : f.subject;
  return `${subject} ${f.relation} ${f.value}`;
}

// Facts the AI gets as "${subject} ${relation} ${value}" (customer kept as-is
// so the model knows who is meant).
export function factForAi(f: MemoryFact): string {
  return `${f.subject} ${f.relation} ${f.value}`;
}

function normalise(category: string): MemoryCategory {
  return (MEMORY_CATEGORIES as readonly string[]).includes(category) ? (category as MemoryCategory) : 'other';
}

export async function loadFacts(key: Uint8Array): Promise<MemoryFact[]> {
  let records: Array<EncryptedBlob & { id: string }>;
  try {
    records = (await api.get<Body<Array<EncryptedBlob & { id: string }>>>('/api/mobile/memory/records')).data.data;
  } catch (err) {
    throw new MemoryError(friendlyErrorMessage(err));
  }
  const facts: MemoryFact[] = [];
  for (const r of records) {
    try {
      facts.push({ ...decryptJson<Omit<MemoryFact, 'id'>>(key, r), id: r.id });
    } catch {
      // Unreadable with this key (e.g. made before a memory reset) — skip.
    }
  }
  return facts;
}

export async function saveFact(key: Uint8Array, input: NewFact): Promise<MemoryFact> {
  const fact: MemoryFact = {
    id: randomId('mem'),
    subject: input.subject.trim(),
    relation: input.relation.trim(),
    value: input.value.trim(),
    category: normalise(input.category),
    createdAt: new Date().toISOString(),
    source: input.source ?? 'chat',
  };
  const { id, ...content } = fact;
  try {
    await api.put(`/api/mobile/memory/records/${id}`, encryptJson(key, content));
  } catch (err) {
    throw new MemoryError(friendlyErrorMessage(err));
  }
  return fact;
}

export async function deleteFact(id: string): Promise<void> {
  try {
    await api.delete(`/api/mobile/memory/records/${id}`);
  } catch (err) {
    throw new MemoryError(friendlyErrorMessage(err));
  }
}

// Same subject/relation/value already remembered (case-insensitive)?
export function isKnown(facts: MemoryFact[], f: Pick<MemoryFact, 'subject' | 'relation' | 'value'>): boolean {
  const k = (x: Pick<MemoryFact, 'subject' | 'relation' | 'value'>) =>
    `${x.subject}|${x.relation}|${x.value}`.toLowerCase().replace(/\s+/g, ' ').trim();
  return facts.some((existing) => k(existing) === k(f));
}

// ── relevance: which facts to share with the AI for this message ───────────
const STOP_WORDS = new Set(
  'a an and are as at be but by can for from have i in is it me my of on or our please the to we with you your'.split(' ')
);

function terms(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .split(/[^a-z0-9À-￿]+/)
      .filter((t) => t.length > 2 && !STOP_WORDS.has(t))
      .map((t) => t.replace(/(ies|s)$/, (m) => (m === 'ies' ? 'y' : '')))
  );
}

// Crude stem so "babysitter" meets "babysitting" and "allergy" meets
// "allergic": the first 5 letters of longer words.
function stem(word: string): string {
  return word.length > 5 ? word.slice(0, 5) : word;
}

// Always useful context, whatever the message is about.
const CORE_CATEGORIES: MemoryCategory[] = ['language', 'location', 'household', 'diet'];

// Picks the facts that matter for `message`:
//   1. core facts (language, home, household, diet);
//   2. facts sharing words with the message;
//   3. their neighbours in the graph — facts about the same subject or value
//      (asking about "Leo" also brings in "Leo is allergic to peanuts").
export function relevantFacts(facts: MemoryFact[], message: string, max = 25): MemoryFact[] {
  const wantStems = new Set(Array.from(terms(message), stem));
  const scored = facts.map((f) => {
    const t = terms(`${f.subject} ${f.relation} ${f.value} ${f.category}`);
    let score = 0;
    t.forEach((w) => {
      if (wantStems.has(stem(w))) score += 2;
    });
    if (CORE_CATEGORIES.includes(f.category)) score += 1;
    return { f, score };
  });

  const direct = scored.filter((s) => s.score >= 2);
  const nodes = new Set<string>();
  // "customer" is linked to almost everything, so it isn't followed as a
  // link — otherwise every fact would count as a neighbour.
  const HUB = 'customer';
  direct.forEach(({ f }) => {
    if (f.subject.toLowerCase() !== HUB) nodes.add(f.subject.toLowerCase());
    if (f.value.toLowerCase() !== HUB) nodes.add(f.value.toLowerCase());
  });
  scored.forEach((s) => {
    if (s.score < 2 && (nodes.has(s.f.subject.toLowerCase()) || nodes.has(s.f.value.toLowerCase()))) s.score += 1.5;
  });

  return scored
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score || b.f.createdAt.localeCompare(a.f.createdAt))
    .slice(0, max)
    .map((s) => s.f);
}
