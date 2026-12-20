// Theme B · Clean Minimal (from the app-building guide).
// Every colour, size, spacing and radius used by the screens lives here.

export type ColorScheme = 'light' | 'dark';

const light = {
  bg: '#FFFFFF',
  surface: '#F6F7F9',
  card: '#FFFFFF',
  primary: '#2563EB',
  onPrimary: '#FFFFFF',
  accent: '#B45309',
  text: '#0F172A',
  muted: '#64748B',
  border: '#E2E8F0',
  success: '#15803D',
  warning: '#B45309',
  danger: '#DC2626',
};

const dark: typeof light = {
  bg: '#0F172A',
  surface: '#1E293B',
  card: '#16213A',
  primary: '#3B82F6',
  onPrimary: '#FFFFFF',
  accent: '#F59E0B',
  text: '#F1F5F9',
  muted: '#94A3B8',
  border: '#334155',
  success: '#4ADE80',
  warning: '#F59E0B',
  danger: '#F87171',
};

export const colors = { light, dark };
export type Colors = typeof light;

export const font = {
  regular: 'Inter_400Regular',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
};

export const size = {
  display: 32,
  h1: 24,
  h2: 20,
  h3: 16,
  body: 16,
  small: 13,
  caption: 12,
};

export const space = { xs: 4, s: 8, m: 16, l: 24, xl: 32, xxl: 48 };

export const radius = { card: 16, button: 12, input: 10, pill: 999 };

export const touch = { min: 48, button: 52 };
