import type { ThemeMode } from '../game/settings.ts';

export type ResolvedTheme = 'light' | 'dark';

export function resolveTheme(
  theme: ThemeMode,
  prefersDark: boolean,
): ResolvedTheme {
  if (theme === 'light' || theme === 'dark') {
    return theme;
  }
  return prefersDark ? 'dark' : 'light';
}

export function themeMetaContent(theme: ThemeMode): string {
  return theme === 'system' ? 'light dark' : theme;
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
