import type { FeedbackKind } from './sound.ts';

const PATTERNS: Record<FeedbackKind, number | number[]> = {
  cookie: 12,
  crumb: 8,
  erase: 10,
  wrong: [30, 40, 30],
  hint: 15,
  undo: 10,
  win: [40, 60, 40, 60, 80],
  fail: [60, 80, 100],
};

export const haptics = {
  tap(kind: FeedbackKind = 'crumb', enabled = true): void {
    if (!enabled) return;
    if (
      typeof navigator === 'undefined' ||
      typeof navigator.vibrate !== 'function'
    ) {
      return;
    }
    try {
      navigator.vibrate(PATTERNS[kind]);
    } catch {
      // Ignore vibration errors on unsupported browsers.
    }
  },
};
