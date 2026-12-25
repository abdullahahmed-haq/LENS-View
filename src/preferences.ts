import { glassBlur, glassRefraction, glassTint } from './design-system/tokens/glass';
import { preferredLocale, type Locale } from './i18n-viewer';

export interface Preferences {
  language: 'system' | Locale;
  theme: 'system' | 'light' | 'dark';
  playbackColor: string;
  opaque: boolean;
  backdropBlur: number;
  glassTint: number;
  glassRefraction: number;
  autoHide: boolean;
}

export const defaults: Preferences = { language: 'system', theme: 'system', playbackColor: '', opaque: false, backdropBlur: glassBlur.default, glassTint: glassTint.default, glassRefraction: glassRefraction.default, autoHide: true };

export function normalizePlaybackColor(value: unknown) {
  return typeof value === 'string' && value.length === 7 && /^#[0-9a-f]{6}$/i.test(value) ? value.toLowerCase() : '';
}

function normalizeRange(value: unknown, range: { min: number; max: number; default: number }) {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.min(range.max, Math.max(range.min, Math.round(value)))
    : range.default;
}

export function normalizePreferences(raw: unknown): Preferences {
  if (typeof raw !== 'object' || raw === null) return { ...defaults };
  const value = raw as Record<string, unknown>;
  return {
    language: value.language === 'en' || value.language === 'ar' ? value.language : defaults.language,
    theme: value.theme === 'light' || value.theme === 'dark' ? value.theme : defaults.theme,
    playbackColor: normalizePlaybackColor(value.playbackColor),
    opaque: typeof value.opaque === 'boolean' ? value.opaque : defaults.opaque,
    backdropBlur: normalizeRange(value.backdropBlur, glassBlur),
    glassTint: normalizeRange(value.glassTint, glassTint),
    glassRefraction: normalizeRange(value.glassRefraction, glassRefraction),
    autoHide: typeof value.autoHide === 'boolean' ? value.autoHide : defaults.autoHide,
  };
}

export function applyPreferences(root: HTMLElement, preferences: Preferences, systemLanguage: string) {
  const locale = preferences.language === 'system' ? preferredLocale(systemLanguage) : preferences.language;
  root.lang = locale;
  root.dir = locale === 'ar' ? 'rtl' : 'ltr';
  root.dataset.theme = preferences.theme;
  root.dataset.opaque = String(preferences.opaque);
  root.toggleAttribute('data-clear-glass', preferences.glassTint < glassTint.default);
  root.style.setProperty('--playback-color', preferences.playbackColor);
  root.style.setProperty('--glass-blur', `${preferences.backdropBlur}px`);
  root.style.setProperty('--glass-tint-level', String(preferences.glassTint / glassTint.max));
  return locale;
}
