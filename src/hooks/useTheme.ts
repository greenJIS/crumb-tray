import { useEffect, useSyncExternalStore } from 'react';
import type { ThemeMode } from '../game/settings.ts';
import {
  applyThemeMeta,
  type ResolvedTheme,
  resolveTheme,
} from '../lib/theme.ts';

const DARK_SCHEME_QUERY = '(prefers-color-scheme: dark)';

function getSnapshot(): boolean {
  if (
    typeof window === 'undefined' ||
    typeof window.matchMedia !== 'function'
  ) {
    return false;
  }
  return window.matchMedia(DARK_SCHEME_QUERY).matches;
}

function getServerSnapshot(): boolean {
  return false;
}

function subscribe(onStoreChange: () => void): () => void {
  if (
    typeof window === 'undefined' ||
    typeof window.matchMedia !== 'function'
  ) {
    return () => {};
  }
  const mql = window.matchMedia(DARK_SCHEME_QUERY);
  mql.addEventListener('change', onStoreChange);
  return () => {
    mql.removeEventListener('change', onStoreChange);
  };
}

export function useTheme(theme: ThemeMode): ResolvedTheme {
  const prefersDark = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot,
  );

  useEffect(() => {
    applyThemeMeta(theme);
  }, [theme]);

  return resolveTheme(theme, prefersDark);
}
