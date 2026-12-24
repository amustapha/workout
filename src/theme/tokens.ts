import type { TextStyle } from 'react-native';

/**
 * "Sunrise" design tokens: warm, rounded and encouraging.
 * Saturated red is reserved for emergency / clinical stop UI only (see docs/ARCHITECTURE.md §5).
 */
export interface Palette {
  bg: string;
  surface: string;
  surfaceMuted: string;
  surfaceSunken: string;
  border: string;
  borderStrong: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  primary: string;
  onPrimary: string;
  primarySoft: string;
  onPrimarySoft: string;
  hero: string;
  onHero: string;
  onHeroMuted: string;
  heroTint: string;
  accent: string;
  accentShadow: string;
  onAccent: string;
  accentSoft: string;
  onAccentSoft: string;
  success: string;
  successStrong: string;
  successSoft: string;
  warning: string;
  warningBorder: string;
  warningSoft: string;
  emergency: string;
  emergencySoft: string;
  emergencyText: string;
  onEmergency: string;
  plate: string;
  shadow: string;
  backdrop: string;
  tints: readonly [string, string, string, string];
}

const light: Palette = {
  bg: '#F5F4FF',
  surface: '#FFFFFF',
  surfaceMuted: '#EFEEFC',
  surfaceSunken: '#E6E4FB',
  border: '#DCD9F3',
  borderStrong: '#B9B5E6',
  text: '#1C1B3A',
  textSecondary: '#46456A',
  textMuted: '#5B5A7A',
  primary: '#4338CA',
  onPrimary: '#FFFFFF',
  primarySoft: '#E6E4FB',
  onPrimarySoft: '#312E81',
  hero: '#4338CA',
  onHero: '#FFFFFF',
  onHeroMuted: '#DEDBFF',
  heroTint: 'rgba(255,255,255,0.16)',
  accent: '#FFC94D',
  accentShadow: '#D9A21F',
  onAccent: '#1C1B3A',
  accentSoft: '#FFF1CC',
  onAccentSoft: '#6B4A00',
  success: '#0E6E48',
  successStrong: '#12A26B',
  successSoft: '#D5F3E6',
  warning: '#7A4300',
  warningBorder: '#E59A2B',
  warningSoft: '#FFF1DB',
  emergency: '#DC2626',
  emergencySoft: '#FEF2F2',
  emergencyText: '#991B1B',
  onEmergency: '#FFFFFF',
  plate: '#FFFFFF',
  shadow: 'rgba(40,30,120,0.10)',
  backdrop: 'rgba(18,17,42,0.55)',
  tints: ['#E6E4FB', '#FFF1CC', '#D5F3E6', '#DDEBFF'],
};

const dark: Palette = {
  bg: '#12112A',
  surface: '#1C1B3A',
  surfaceMuted: '#25244A',
  surfaceSunken: '#2E2D57',
  border: '#34335E',
  borderStrong: '#4A4880',
  text: '#F3F2FF',
  textSecondary: '#CFCDEE',
  textMuted: '#A9A7D2',
  primary: '#9C97FF',
  onPrimary: '#12112A',
  primarySoft: '#2E2A6B',
  onPrimarySoft: '#E0DEFF',
  hero: '#3B34B8',
  onHero: '#FFFFFF',
  onHeroMuted: '#D6D3FF',
  heroTint: 'rgba(255,255,255,0.14)',
  accent: '#FFC94D',
  accentShadow: '#A87C12',
  onAccent: '#1C1B3A',
  accentSoft: '#3A3120',
  onAccentSoft: '#FFE3A1',
  success: '#7FE3BD',
  successStrong: '#34D399',
  successSoft: '#173D31',
  warning: '#FCD58A',
  warningBorder: '#D9A21F',
  warningSoft: '#3A2E16',
  emergency: '#DC2626',
  emergencySoft: '#3A1418',
  emergencyText: '#FCA5A5',
  onEmergency: '#FFFFFF',
  plate: '#F3F2FC',
  shadow: 'rgba(0,0,0,0.35)',
  backdrop: 'rgba(5,5,15,0.7)',
  tints: ['#2E2A6B', '#3A3120', '#173D31', '#1D2F4D'],
};

export const PALETTES = { light, dark } as const;

/**
 * Semantic roles for surfaces that intentionally ignore the light/dark palette:
 * the alarm screen (always dark), the exercise illustration plate (always light)
 * and the colorblind-safe muscle map (P/S/T hues + hatch/dash encodings).
 */
export const COLOR_ROLES = {
  alarm: {
    bg: '#12112A',
    halo: '#25235A',
    gold: '#FFC857',
    sub: '#F5F3FF',
  },
  illustration: {
    ink: '#1F2937',
    far: '#9CA3AF',
    prop: '#6B7280',
    mistake: '#92400E',
    mistakeSoft: '#FEF3C7',
    accent: '#1765A3',
    breathRing: '#0D9488',
    shapeFill: '#E5E7EB',
    head: '#FFFFFF',
    held: '#374151',
    badgeText: '#312E81',
    badgeBg: '#E6E4FB',
    phaseText: '#0F4C81',
    phaseBg: '#DCEEFB',
    progressTrack: '#E5E7EB',
  },
  muscleMap: {
    primary: '#B83A16',
    primaryStroke: '#6E2210',
    secondary: '#1765A3',
    targetTissue: '#7042A1',
    targetTissueFill: 'rgba(112,66,161,0.2)',
    stabilizer: '#6B7280',
    inactiveFill: '#EEF0F3',
    inactiveStroke: '#CBD0D8',
    hatchBg: '#DCEBF7',
    bodyFill: '#F7F8FA',
    bodyStroke: '#9AA1AD',
    markerFill: '#FFFFFF',
    label: '#374151',
    chipBg: '#FFFFFF',
    chipText: '#1F2937',
  },
} as const;

/** Nunito families keyed by weight. Custom fonts carry their weight in the family name. */
export const FONTS = {
  medium: 'Nunito_500Medium',
  semibold: 'Nunito_600SemiBold',
  bold: 'Nunito_700Bold',
  extrabold: 'Nunito_800ExtraBold',
  black: 'Nunito_900Black',
} as const;

export const RADII = { sm: 12, md: 16, lg: 20, xl: 24, xxl: 28, pill: 999 } as const;

export const SPACE = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28 } as const;

export type TextVariant =
  | 'display'
  | 'title'
  | 'heading'
  | 'subheading'
  | 'body'
  | 'bodyStrong'
  | 'small'
  | 'label'
  | 'caption'
  | 'eyebrow'
  | 'timer';

export const TYPE: Record<TextVariant, TextStyle> = {
  display: { fontFamily: FONTS.black, fontSize: 32, lineHeight: 38, letterSpacing: -0.4 },
  title: { fontFamily: FONTS.black, fontSize: 28, lineHeight: 34, letterSpacing: -0.3 },
  heading: { fontFamily: FONTS.extrabold, fontSize: 20, lineHeight: 26 },
  subheading: { fontFamily: FONTS.extrabold, fontSize: 17, lineHeight: 22 },
  body: { fontFamily: FONTS.semibold, fontSize: 16, lineHeight: 23 },
  bodyStrong: { fontFamily: FONTS.bold, fontSize: 16, lineHeight: 23 },
  small: { fontFamily: FONTS.semibold, fontSize: 14, lineHeight: 20 },
  label: { fontFamily: FONTS.extrabold, fontSize: 15, lineHeight: 20 },
  caption: { fontFamily: FONTS.bold, fontSize: 13, lineHeight: 18 },
  eyebrow: { fontFamily: FONTS.black, fontSize: 12, lineHeight: 16, letterSpacing: 1.2, textTransform: 'uppercase' },
  timer: { fontFamily: FONTS.black, fontSize: 64, lineHeight: 72, fontVariant: ['tabular-nums'] },
};

export interface Theme {
  scheme: 'light' | 'dark';
  isDark: boolean;
  colors: Palette;
  fonts: typeof FONTS;
  radii: typeof RADII;
  space: typeof SPACE;
  type: typeof TYPE;
}

export function buildTheme(scheme: 'light' | 'dark'): Theme {
  return {
    scheme,
    isDark: scheme === 'dark',
    colors: PALETTES[scheme],
    fonts: FONTS,
    radii: RADII,
    space: SPACE,
    type: TYPE,
  };
}

/** Maximum content width so web and tablets keep a phone-like reading column. */
export const CONTENT_MAX_WIDTH = 680;
