import type { ThemeId } from '../types.ts';

export interface ThemeMeta {
  id: ThemeId;
  labelEn: string;
  labelBn: string;
  isDark: boolean;
  canvas: string;
  surface: string;
  surfaceRaised: string;
  hairline: string;
  ink: string;
  inkMuted: string;
  accent: string;
  accentInk: string;
  success: string;
  danger: string;
}

export const THEMES: ThemeMeta[] = [
  {
    id: 'midnight',
    labelEn: 'Midnight',
    labelBn: 'মিডনাইট',
    isDark: true,
    canvas: '#0B0F17',
    surface: '#121826',
    surfaceRaised: '#172033',
    hairline: '#1F2A3E',
    ink: '#E2E8F0',
    inkMuted: '#94A3B8',
    accent: '#F59E0B',
    accentInk: '#0B0F17',
    success: '#10B981',
    danger: '#F43F5E',
  },
  {
    id: 'light',
    labelEn: 'Daylight',
    labelBn: 'ডে-লাইট',
    isDark: false,
    canvas: '#F8FAFC',
    surface: '#FFFFFF',
    surfaceRaised: '#F1F5F9',
    hairline: '#E2E8F0',
    ink: '#0F172A',
    inkMuted: '#475569',
    accent: '#D97706',
    accentInk: '#FFFFFF',
    success: '#059669',
    danger: '#E11D48',
  },
  {
    id: 'forest',
    labelEn: 'Forest',
    labelBn: 'ফরেস্ট',
    isDark: true,
    canvas: '#0A1410',
    surface: '#11211B',
    surfaceRaised: '#172C24',
    hairline: '#213B31',
    ink: '#E6F2EC',
    inkMuted: '#9BB8AB',
    accent: '#EAB308',
    accentInk: '#0A1410',
    success: '#34D399',
    danger: '#FB7185',
  },
  {
    id: 'ocean',
    labelEn: 'Ocean',
    labelBn: 'ওশান',
    isDark: true,
    canvas: '#08111D',
    surface: '#101E30',
    surfaceRaised: '#162940',
    hairline: '#1E3450',
    ink: '#E2ECF7',
    inkMuted: '#93ADC9',
    accent: '#38BDF8',
    accentInk: '#08111D',
    success: '#10B981',
    danger: '#FB7185',
  },
];

const THEME_STORAGE_KEY = 'lipitype_theme_v1';

export function getThemeMeta(id: ThemeId): ThemeMeta {
  return THEMES.find((t) => t.id === id) || THEMES[0];
}

export function loadStoredTheme(): ThemeId {
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (raw === 'midnight' || raw === 'light' || raw === 'forest' || raw === 'ocean') {
      return raw;
    }
  } catch {
    // Ignore storage unavailability
  }
  return 'midnight';
}

export function applyThemeToDocument(theme: ThemeId): void {
  if (typeof document === 'undefined') return;
  const meta = getThemeMeta(theme);
  const root = document.documentElement;
  root.setAttribute('data-theme', meta.id);
  if (meta.isDark) {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
  const themeColorMeta = document.querySelector('meta[name="theme-color"]');
  if (themeColorMeta) {
    themeColorMeta.setAttribute('content', meta.canvas);
  }
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, meta.id);
  } catch {
    // Ignore storage unavailability
  }
}
