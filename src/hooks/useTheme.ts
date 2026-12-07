import { useEffect } from 'react';
import type { ThemeMode } from '../game/settings.ts';
import { applyThemeMeta, type ResolvedTheme } from '../lib/theme.ts';

export function useTheme(theme: ThemeMode): ResolvedTheme {
  useEffect(() => {
    applyThemeMeta(theme);
  }, [theme]);

  return theme;
}
