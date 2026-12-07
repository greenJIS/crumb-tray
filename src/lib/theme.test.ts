import { afterEach, describe, expect, it } from 'vitest';
import { applyThemeMeta, resolveTheme, themeMetaContent } from './theme.ts';

afterEach(() => {
  document.querySelector('meta[name="color-scheme"]')?.remove();
});

describe('resolveTheme', () => {
  it('returns light or dark theme directly', () => {
    expect(resolveTheme('light')).toBe('light');
    expect(resolveTheme('dark')).toBe('dark');
  });
});

describe('themeMetaContent and applyThemeMeta', () => {
  it('maps light and dark themes to their own name', () => {
    expect(themeMetaContent('light')).toBe('light');
    expect(themeMetaContent('dark')).toBe('dark');
  });

  it('creates or updates meta[name="color-scheme"] in document.head', () => {
    applyThemeMeta('dark');
    const meta = document.querySelector<HTMLMetaElement>(
      'meta[name="color-scheme"]',
    );
    expect(meta).not.toBeNull();
    expect(meta?.content).toBe('dark');

    applyThemeMeta('light');
    expect(meta?.content).toBe('light');
  });
});
