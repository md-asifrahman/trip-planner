import { Platform } from 'react-native';

/**
 * Design tokens.
 *
 * Teal accent, matching the web app, so the two clients read as one product. Everything the UI
 * needs — colour, type scale, spacing, radii, elevation — comes from here rather than being
 * hard-coded per screen, which is what keeps six tabs of dense list UI looking like one app.
 */

const palette = {
  teal900: '#134E4A',
  teal800: '#115E59',
  teal700: '#0F766E',
  teal600: '#0D9488',
  teal100: '#CCFBF1',
  teal50: '#F0FDFA',

  slate900: '#0F172A',
  slate700: '#334155',
  slate500: '#64748B',
  slate300: '#CBD5E1',
  slate200: '#E2E8F0',
  slate100: '#F1F5F9',
  slate50: '#F8FAFC',

  amber600: '#D97706',
  amber100: '#FEF3C7',
  red600: '#DC2626',
  red700: '#B91C1C',
  red100: '#FEE2E2',
  green600: '#059669',
  green100: '#D1FAE5',
  white: '#FFFFFF',
};

/**
 * Shadows are expressed once per level because the two platforms take different props: iOS reads
 * the `shadow*` family, Android only `elevation`. Spreading a level gives both.
 */
const elevation = {
  none: {},
  sm: Platform.select({
    ios: {
      shadowColor: palette.slate900,
      shadowOpacity: 0.05,
      shadowRadius: 6,
      shadowOffset: { width: 0, height: 2 },
    },
    default: { elevation: 1 },
  }),
  md: Platform.select({
    ios: {
      shadowColor: palette.slate900,
      shadowOpacity: 0.08,
      shadowRadius: 14,
      shadowOffset: { width: 0, height: 6 },
    },
    default: { elevation: 3 },
  }),
} as const;

export const theme = {
  colors: {
    primary: palette.teal700,
    primaryDark: palette.teal800,
    primaryDeep: palette.teal900,
    primaryBright: palette.teal600,
    primarySoft: palette.teal100,
    primaryTint: palette.teal50,

    accent: palette.amber600,
    accentSoft: palette.amber100,

    background: palette.slate50,
    surface: palette.white,
    surfaceAlt: palette.slate100,
    border: palette.slate200,
    borderStrong: palette.slate300,

    text: palette.slate900,
    textSoft: palette.slate700,
    muted: palette.slate500,
    onPrimary: palette.white,

    danger: palette.red600,
    dangerDark: palette.red700,
    dangerSoft: palette.red100,
    success: palette.green600,
    successSoft: palette.green100,
  },

  /** 4pt grid. `spacing(3)` is 12. */
  spacing: (n: number) => n * 4,

  radius: { sm: 8, md: 12, lg: 16, xl: 22, pill: 999 },

  elevation,

  /** Type scale. `weight` is separate so a size can be reused at different emphases. */
  type: {
    display: { fontSize: 28, fontWeight: '800' as const, letterSpacing: -0.5 },
    title: { fontSize: 22, fontWeight: '800' as const, letterSpacing: -0.3 },
    heading: { fontSize: 17, fontWeight: '700' as const },
    section: { fontSize: 12, fontWeight: '700' as const, letterSpacing: 0.8 },
    body: { fontSize: 15, fontWeight: '400' as const },
    bodyStrong: { fontSize: 15, fontWeight: '600' as const },
    label: { fontSize: 13, fontWeight: '600' as const },
    caption: { fontSize: 12.5, fontWeight: '400' as const },
    numeric: { fontSize: 32, fontWeight: '800' as const, letterSpacing: -1 },
  },
} as const;

/** Default currency for new trips: Bangladeshi taka. */
export const DEFAULT_CURRENCY = 'BDT';

/** Currencies offered as one-tap choices; anything else can still be typed. */
export const CURRENCY_PRESETS = ['BDT', 'USD', 'EUR', 'GBP', 'INR', 'JPY'] as const;
