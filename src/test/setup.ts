import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, beforeEach } from 'vitest';
import { resetWebglForTests } from '../lib/webgl.ts';

let matchMediaMatches = false;
const mediaQueryLists = new Set<StubMediaQueryList>();
const resizeObservers = new Set<StubResizeObserver>();

class StubMediaQueryList extends EventTarget implements MediaQueryList {
  readonly media: string;
  onchange:
    ((this: MediaQueryList, ev: MediaQueryListEvent) => unknown) | null = null;
  private readonly legacyListeners = new Set<
    (this: MediaQueryList, ev: MediaQueryListEvent) => unknown
  >();

  constructor(media: string) {
    super();
    this.media = media;
  }

  get matches(): boolean {
    return matchMediaMatches;
  }

  addListener(
    callback:
      ((this: MediaQueryList, ev: MediaQueryListEvent) => unknown) | null,
  ): void {
    if (callback) {
      this.legacyListeners.add(callback);
    }
  }

  removeListener(
    callback:
      ((this: MediaQueryList, ev: MediaQueryListEvent) => unknown) | null,
  ): void {
    if (callback) {
      this.legacyListeners.delete(callback);
    }
  }

  notifyChange(): void {
    const event: MediaQueryListEvent = Object.assign(new Event('change'), {
      matches: matchMediaMatches,
      media: this.media,
    });
    this.dispatchEvent(event);
    this.onchange?.call(this, event);
    for (const listener of [...this.legacyListeners]) {
      listener.call(this, event);
    }
  }
}

function stubMatchMedia(query: string): MediaQueryList {
  const mql = new StubMediaQueryList(query);
  mediaQueryLists.add(mql);
  return mql;
}

function createContentRect(width: number): DOMRectReadOnly {
  return {
    x: 0,
    y: 0,
    width,
    height: 0,
    top: 0,
    right: width,
    bottom: 0,
    left: 0,
    toJSON() {
      return {
        x: 0,
        y: 0,
        width,
        height: 0,
        top: 0,
        right: width,
        bottom: 0,
        left: 0,
      };
    },
  };
}

function createResizeObserverEntry(
  target: Element,
  width: number,
): ResizeObserverEntry {
  const size: ResizeObserverSize = { inlineSize: width, blockSize: 0 };
  return {
    target,
    contentRect: createContentRect(width),
    borderBoxSize: [size],
    contentBoxSize: [size],
    devicePixelContentBoxSize: [size],
  };
}

class StubResizeObserver implements ResizeObserver {
  private readonly callback: ResizeObserverCallback;
  private readonly targets = new Set<Element>();

  constructor(callback: ResizeObserverCallback) {
    this.callback = callback;
    resizeObservers.add(this);
  }

  observe(target: Element): void {
    this.targets.add(target);
  }

  unobserve(target: Element): void {
    this.targets.delete(target);
  }

  disconnect(): void {
    this.targets.clear();
  }

  notify(width: number): void {
    if (this.targets.size === 0) {
      return;
    }
    const entries = [...this.targets].map((target) =>
      createResizeObserverEntry(target, width),
    );
    this.callback(entries, this);
  }
}

function installStubs(): void {
  Object.defineProperty(globalThis, 'matchMedia', {
    configurable: true,
    writable: true,
    value: stubMatchMedia,
  });
  if (typeof window !== 'undefined') {
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      writable: true,
      value: stubMatchMedia,
    });
  }
  Object.defineProperty(globalThis, 'ResizeObserver', {
    configurable: true,
    writable: true,
    value: StubResizeObserver,
  });
  if (typeof window !== 'undefined') {
    Object.defineProperty(window, 'ResizeObserver', {
      configurable: true,
      writable: true,
      value: StubResizeObserver,
    });
  }
}

function resetStubs(): void {
  matchMediaMatches = false;
  mediaQueryLists.clear();
  for (const observer of resizeObservers) {
    observer.disconnect();
  }
  resizeObservers.clear();
  installStubs();
}

export function setMatchMedia(matches: boolean): void {
  matchMediaMatches = matches;
  for (const mql of [...mediaQueryLists]) {
    mql.notifyChange();
  }
}

export function setResizeWidth(px: number): void {
  for (const observer of [...resizeObservers]) {
    observer.notify(px);
  }
}

installStubs();

beforeEach(() => {
  installStubs();
});

afterEach(() => {
  cleanup();
  resetStubs();
  resetWebglForTests();
});
