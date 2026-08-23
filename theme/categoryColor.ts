import { colors } from './colors';

// Deterministic category → pastel mapping (design reference's 5-pastel
// palette) so the same category always gets the same tile color across the
// app, without needing a color field from the backend.
const PASTELS = [colors.butter, colors.peach, colors.pastelPink, colors.lilac, colors.mint] as const;

export function pastelForCategory(key: string): string {
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  }
  return PASTELS[hash % PASTELS.length];
}
