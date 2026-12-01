import { describe, expect, it, vi } from 'vitest';
import { setMatchMedia, setResizeWidth } from './setup.ts';

describe('matchMedia stub', () => {
  it('installs matchMedia on window and globalThis defaulting to false', () => {
    expect(window.matchMedia).toBe(globalThis.matchMedia);
    const mql = window.matchMedia('(prefers-reduced-motion: reduce)');
    expect(mql.matches).toBe(false);
    expect(mql.media).toBe('(prefers-reduced-motion: reduce)');
  });

  it('setMatchMedia(true) updates matches and calls a registered change listener once', () => {
    const query = '(prefers-reduced-motion: reduce)';
    const mql = window.matchMedia(query);
    const listener = vi.fn();
    mql.addEventListener('change', listener);

    setMatchMedia(true);

    expect(window.matchMedia(query).matches).toBe(true);
    expect(mql.matches).toBe(true);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener.mock.calls[0]?.[0]).toMatchObject({
      matches: true,
      media: query,
    });
  });

  it('supports removeEventListener and resets state across tests', () => {
    const mql = window.matchMedia('(prefers-reduced-motion: reduce)');
    expect(mql.matches).toBe(false);

    const listener = vi.fn();
    mql.addEventListener('change', listener);
    mql.removeEventListener('change', listener);

    setMatchMedia(true);

    expect(listener).not.toHaveBeenCalled();
  });
});

describe('ResizeObserver stub', () => {
  it('installs ResizeObserver on window and globalThis and never fires on its own', () => {
    expect(window.ResizeObserver).toBe(globalThis.ResizeObserver);
    const cb = vi.fn();
    const observer = new window.ResizeObserver(cb);
    const el = document.createElement('div');

    observer.observe(el);

    expect(cb).not.toHaveBeenCalled();
  });

  it('setResizeWidth(300) calls a registered observer callback with contentRect.width 300', () => {
    const cb = vi.fn();
    const observer = new ResizeObserver(cb);
    const el = document.createElement('div');
    observer.observe(el);

    setResizeWidth(300);

    expect(cb).toHaveBeenCalledTimes(1);
    const [entries, obs] = cb.mock.calls[0] ?? [];
    expect(entries).toHaveLength(1);
    expect(entries[0]?.contentRect.width).toBe(300);
    expect(obs).toBe(observer);
  });

  it('stops notifying after unobserve or disconnect', () => {
    const cb = vi.fn();
    const observer = new ResizeObserver(cb);
    const el1 = document.createElement('div');
    const el2 = document.createElement('div');

    observer.observe(el1);
    observer.observe(el2);
    observer.unobserve(el1);
    setResizeWidth(400);
    expect(cb).toHaveBeenCalledTimes(1);
    expect(cb.mock.calls[0]?.[0]).toHaveLength(1);

    observer.disconnect();
    setResizeWidth(500);
    expect(cb).toHaveBeenCalledTimes(1);
  });
});
