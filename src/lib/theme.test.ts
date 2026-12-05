import { afterEach, describe, expect, it } from 'vitest';
import { applyThemeMeta, resolveTheme, themeMetaContent } from './theme.ts';

afterEach(() => {
  document.querySelector('meta[name="color-scheme"]')?.remove();
});

describe('resolveTheme', () => {
  it('returns pinned light or dark regardless of system preference', () => {
    expect(resolveTheme('light', true)).toBe('light');
    expect(resolveTheme('light', false)).toBe('light');
    expect(resolveTheme('dark', true)).toBe('dark');
    expect(resolveTheme('dark', false)).toBe('dark');
  });

  it('follows system preference when theme is system', () => {
    expect(resolveTheme('system', false)).toBe('light');
    expect(resolveTheme('system', true)).toBe('dark');
  });
});

describe('themeMetaContent and applyThemeMeta', () => {
  it('maps system to light dark and explicit themes to their own name', () => {
    expect(themeMetaContent('system')).toBe('light dark');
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

    applyThemeMeta('system');
    expect(meta?.content).toBe('light dark');
  });
});
