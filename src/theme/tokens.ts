/** Blue always means English and rust always means Spanish. */
const FILLS = { enFill: '#1F4FD1', esFill: '#A8430E', onFill: '#FFFFFF' };

const light = {
  ...FILLS,
  enText: '#1F4FD1',
  esText: '#A8430E',
  text: '#14202B',
  textSecondary: '#55606E',
  danger: '#B3261E',
  card: '#FFFFFF',
  neutral: '#E6E9EF',
  border: '#C9D0DC',
  strong: '#14202B',
  onStrong: '#FFFFFF',
  halfEn: '#E7EDFB',
  halfEs: '#FBEDE4',
};

const dark: typeof light = {
  ...FILLS,
  enText: '#8FB0FF',
  esText: '#F2A477',
  text: '#EEF2F6',
  textSecondary: '#A9B4C0',
  danger: '#FFB4AB',
  card: '#1A242E',
  neutral: '#2A3642',
  border: '#35424F',
  strong: '#EEF2F6',
  onStrong: '#14202B',
  halfEn: '#1A2540',
  halfEs: '#2E2019',
};

function platformColors(isDark: boolean, android: boolean) {
  const base = isDark ? dark : light;
  if (!android) {
    return {
      background: isDark ? '#0F161D' : '#F2F3F6',
      sourceCard: base.card,
      tabBar: base.card,
      tabPill: base.card, // iOS marks the active tab with color alone
      tabActive: base.enText,
    };
  }
  return {
    background: isDark ? '#0F161D' : '#F7F8FC',
    sourceCard: isDark ? '#1D2838' : '#E9EEF8',
    tabBar: isDark ? '#17212B' : '#EAEEF7',
    tabPill: isDark ? '#2B3B5E' : '#D3DEF8',
    tabActive: base.text,
  };
}

export type Colors = typeof light & ReturnType<typeof platformColors>;

export function createTheme(isDark: boolean, os: string) {
  const android = os === 'android';
  const colors: Colors = { ...(isDark ? dark : light), ...platformColors(isDark, android) };
  return {
    isDark,
    android,
    colors,
    radius: android
      ? { card: 16, row: 12, button: 22, wide: 26, bar: 28, swap: 22, mic: 28, chip: 10, icon: 22 }
      : { card: 22, row: 16, button: 14, wide: 16, bar: 18, swap: 13, mic: 44, chip: 22, icon: 14 },
    spacing: { screen: 20, gap: 14, card: 18, small: 8 },
    minTouch: android ? 48 : 44,
    title: android
      ? { fontSize: 22, fontWeight: '500' as const }
      : { fontSize: 30, fontWeight: '700' as const, letterSpacing: -0.6 },
    /** iOS lifts cards with a soft shadow; Android outlines them. */
    lift: android
      ? { borderWidth: 1, borderColor: colors.border }
      : { boxShadow: isDark ? undefined : '0 8px 24px rgba(20,32,43,0.07)' },
  };
}

export type Theme = ReturnType<typeof createTheme>;
