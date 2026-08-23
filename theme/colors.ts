// ── Legacy palette — still used by screens not yet restyled from the
// design-reference wireframe (design-reference/design_handoff_chillmama_customer_app).
// Will be retired once every screen migrates to the tokens below.
export const colors = {
  tealLightest: '#F0FDFB',
  tealLight: '#E8FAF8',
  teal: '#3ECFBC',
  tealDark: '#2AB5A2',
  cream: '#F7FFFE',
  ink: '#1A2E2C',
  ink2: '#2D4A47',
  gray: '#5A7573',
  grayLight: '#8FA8A6',
  border: '#D4ECEA',
  pink: '#F4A7B9',
  white: '#FFFFFF',

  // ── Design-reference tokens — see the wireframe's README.md "Design
  // tokens" table. `brand` is the one deliberate substitution: the
  // wireframe's own author flagged its green (#3fa37b) as an unconfirmed
  // guess ("send me the exact hex and I'll swap it in one line"). We
  // already have the real, confirmed Chillmama brand color from the
  // webapp's tailwind.config.ts (teal-400, #3ECFBC) — using that instead of
  // the wireframe's placeholder. Everything else matches the reference
  // exactly.
  brand: '#3ECFBC',
  brandDark: '#2AB5A2',
  brandLight: '#E8FAF8',
  butter: '#FFE1A8',
  peach: '#FFD3B0',
  pastelPink: '#FBC7CE',
  lilac: '#DED0F4',
  mint: '#C8E9D5',
  line: '#241F1C', // "ink" — all text, all 1.5px borders
  box: '#FFFDF7', // card surface
  screenBg: '#FDF4E6', // app canvas inside the phone frame
  muted: '#6B625A', // secondary copy
  dim: '#9A8F80', // placeholder / code text
} as const;
