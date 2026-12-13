/**
 * Jetons de design SkillSwap — noir & blanc minimal, cartes arrondies,
 * typographie Inter, accents discrets.
 */
export const colors = {
  ink: '#111110',
  inkSoft: '#37372F',
  muted: '#8B8B83',
  mutedSoft: '#B4B4AC',
  border: '#E9E9E3',
  borderStrong: '#D8D8D0',
  surface: '#FFFFFF',
  surfaceMuted: '#F6F6F2',
  surfaceSunken: '#EFEFE9',
  accent: '#111110',
  accentInk: '#FFFFFF',
  success: '#2F7D5B',
  successSoft: '#E7F2EC',
  warning: '#A96B19',
  warningSoft: '#FBF0DE',
  danger: '#BF4238',
  dangerSoft: '#FBEAE8',
  codeBg: '#151514',
  codeText: '#EDEDE6',
  codeMuted: '#8E8E86',
  overlay: 'rgba(17,17,16,0.45)',
} as const;

export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 28,
  xxxl: 40,
} as const;

export const radii = {
  xs: 8,
  sm: 12,
  md: 16,
  lg: 20,
  xl: 26,
  xxl: 32,
  pill: 999,
} as const;

export const fonts = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
} as const;

export const typography = {
  display: { fontFamily: fonts.bold, fontSize: 30, lineHeight: 34, letterSpacing: -0.8 },
  title: { fontFamily: fonts.bold, fontSize: 23, lineHeight: 28, letterSpacing: -0.5 },
  headline: { fontFamily: fonts.semibold, fontSize: 18, lineHeight: 23, letterSpacing: -0.3 },
  body: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 22 },
  bodyStrong: { fontFamily: fonts.medium, fontSize: 15, lineHeight: 22 },
  label: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 18 },
  caption: { fontFamily: fonts.medium, fontSize: 11, lineHeight: 15, letterSpacing: 0.5 },
  micro: { fontFamily: fonts.regular, fontSize: 10, lineHeight: 13 },
} as const;

export const shadows = {
  card: {
    shadowColor: '#111110',
    shadowOpacity: 0.05,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 2,
  },
  floating: {
    shadowColor: '#111110',
    shadowOpacity: 0.22,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 10 },
    elevation: 8,
  },
} as const;
