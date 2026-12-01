import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  hasWebGL,
  isFlatForced,
  isSceneBroken,
  markSceneBroken,
  resetWebglForTests,
} from './webgl.ts';

interface FakeExtension {
  loseContext: () => void;
}

interface FakeContext {
  getExtension: (name: string) => FakeExtension | null;
}

const originalGetContext = Object.getOwnPropertyDescriptor(
  HTMLCanvasElement.prototype,
  'getContext',
);

function stubGetContext(impl: (contextId: string) => FakeContext | null) {
  const fn = vi.fn(impl);
  Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
    configurable: true,
    writable: true,
    value: fn,
  });
  return fn;
}

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  resetWebglForTests();
});

afterEach(() => {
  if (originalGetContext) {
    Object.defineProperty(
      HTMLCanvasElement.prototype,
      'getContext',
      originalGetContext,
    );
  }
  vi.restoreAllMocks();
  resetWebglForTests();
});

describe('hasWebGL', () => {
  it('returns false when getContext returns null', () => {
    const getContext = stubGetContext(() => null);

    expect(hasWebGL()).toBe(false);
    expect(getContext).toHaveBeenCalledWith('webgl2');
    expect(getContext).toHaveBeenCalledWith('webgl');
  });

  it('returns true even if WEBGL_lose_context extension is unavailable', () => {
    stubGetContext(() => ({ getExtension: () => null }));

    expect(hasWebGL()).toBe(true);
  });

  it('returns true and releases the context once when WebGL is available', () => {
    const loseContext = vi.fn();
    const getExtension = vi.fn(() => ({ loseContext }));
    const getContext = stubGetContext((id) =>
      id === 'webgl2' ? { getExtension } : null,
    );

    expect(hasWebGL()).toBe(true);
    expect(getContext).toHaveBeenCalledTimes(1);
    expect(getExtension).toHaveBeenCalledWith('WEBGL_lose_context');
    expect(loseContext).toHaveBeenCalledTimes(1);
  });

  it('falls back to webgl when webgl2 returns null', () => {
    const loseContext = vi.fn();
    const getExtension = vi.fn(() => ({ loseContext }));
    const getContext = stubGetContext((id) =>
      id === 'webgl' ? { getExtension } : null,
    );

    expect(hasWebGL()).toBe(true);
    expect(getContext).toHaveBeenNthCalledWith(1, 'webgl2');
    expect(getContext).toHaveBeenNthCalledWith(2, 'webgl');
    expect(loseContext).toHaveBeenCalledTimes(1);
  });

  it('caches the probe result across repeated calls', () => {
    const loseContext = vi.fn();
    const getContext = stubGetContext(() => ({
      getExtension: () => ({ loseContext }),
    }));

    expect(hasWebGL()).toBe(true);
    expect(hasWebGL()).toBe(true);
    expect(getContext).toHaveBeenCalledTimes(1);
    expect(loseContext).toHaveBeenCalledTimes(1);
  });

  it('re-probes after resetWebglForTests()', () => {
    const getContextNull = stubGetContext(() => null);
    expect(hasWebGL()).toBe(false);
    expect(getContextNull).toHaveBeenCalledTimes(2);

    resetWebglForTests();

    const loseContext = vi.fn();
    const getContextOk = stubGetContext(() => ({
      getExtension: () => ({ loseContext }),
    }));
    expect(hasWebGL()).toBe(true);
    expect(getContextOk).toHaveBeenCalledTimes(1);
  });
});

describe('isFlatForced', () => {
  it('returns true for ?flat=1', () => {
    expect(isFlatForced('?flat=1')).toBe(true);
    expect(isFlatForced('?tier=easy&flat=1')).toBe(true);
  });

  it('returns false for ?flat=0 and empty string', () => {
    expect(isFlatForced('?flat=0')).toBe(false);
    expect(isFlatForced('')).toBe(false);
  });
});

describe('scene broken session flag', () => {
  it('is false by default, becomes true on markSceneBroken(), and clears on resetWebglForTests()', () => {
    expect(isSceneBroken()).toBe(false);

    markSceneBroken();
    expect(isSceneBroken()).toBe(true);

    resetWebglForTests();
    expect(isSceneBroken()).toBe(false);
  });
});
