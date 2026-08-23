// Design-reference typography (README.md "Design language"): Caprasimo for
// all headings/display/titles/numbers, Figtree for body. Never use
// Caprasimo for body copy. Loaded via @expo-google-fonts in App.tsx.
export const fonts = {
  heading: 'Caprasimo_400Regular',
  bodyRegular: 'Figtree_400Regular',
  bodySemiBold: 'Figtree_600SemiBold',
  bodyBold: 'Figtree_700Bold',
  bodyExtraBold: 'Figtree_800ExtraBold',
} as const;
