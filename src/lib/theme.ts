import type { ThemeMode } from '../game/settings.ts';

export type ResolvedTheme = ThemeMode;

export function resolveTheme(theme: ThemeMode): ResolvedTheme {
  return theme;
}

export function themeMetaContent(theme: ThemeMode): string {
  return theme;
}

export function applyThemeMeta(theme: ThemeMode): void {
  if (typeof document === 'undefined') return;
  let meta = document.querySelector<HTMLMetaElement>(
    'meta[name="color-scheme"]',
  );
  if (!meta) {
    meta = document.createElement('meta');
    meta.name = 'color-scheme';
    document.head.appendChild(meta);
  }
  meta.content = themeMetaContent(theme);
}
