// EzeHub Premium Theme - Exact Brand Colors

const GOLD = '#C8922A';
const GOLD_TINT = '#C8922A20';
const GOLD_DARK_LIGHT = '#9E7420';
const GOLD_DARK_DARK = '#E8A830';

export const lightTheme = {
  background: '#FAF8F5',
  surface: '#FFFFFF',
  surfaceElevated: '#FFFFFF',
  cardBg: '#FFFFFF',
  cardBorder: '#E8E0D4',

  primary: GOLD,
  primaryDark: GOLD_DARK_LIGHT,
  primaryLight: GOLD_TINT,
  primarySoft: '#F5EDD8',

  text: '#1A1A1A',
  textSecondary: '#6B6B6B',
  textMuted: '#999999',
  textOnPrimary: '#FFFFFF',

  success: '#2E7D32',
  error: '#C62828',
  warning: '#E65100',

  inputBg: '#F5F2EE',
  inputBorder: '#E8E0D4',
  divider: '#E8E0D4',

  tabBar: '#FFFFFF',
  tabActive: GOLD,
  tabInactive: '#999999',

  avatarBg: GOLD,
  chevron: GOLD_DARK_LIGHT,
  shimmer: '#F0ECE3',
  overlay: 'rgba(0,0,0,0.04)',
};

export const darkTheme = {
  background: '#0D0D0D',
  surface: '#1A1A1A',
  surfaceElevated: '#222222',
  cardBg: '#1A1A1A',
  cardBorder: '#C8922A40',

  primary: GOLD_DARK_DARK,
  primaryDark: GOLD,
  primaryLight: '#C8922A20',
  primarySoft: '#2A2010',

  text: '#FFFFFF',
  textSecondary: '#B0B0B0',
  textMuted: '#666666',
  textOnPrimary: '#0D0D0D',

  success: '#4CAF50',
  error: '#EF5350',
  warning: '#FFA726',

  inputBg: '#1A1A1A',
  inputBorder: '#333333',
  divider: '#252525',

  tabBar: '#0D0D0D',
  tabActive: GOLD_DARK_DARK,
  tabInactive: '#666666',

  avatarBg: GOLD,
  chevron: GOLD_DARK_DARK,
  shimmer: '#1F1F1F',
  overlay: 'rgba(255,255,255,0.03)',
};
