import { afterEach, describe, expect, it, vi } from 'vitest';
import { haptics } from './haptics.ts';
import type { FeedbackKind } from './sound.ts';

const origVibrate = Object.getOwnPropertyDescriptor(
  Navigator.prototype,
  'vibrate',
);

afterEach(() => {
  vi.restoreAllMocks();
  if (origVibrate) {
    Object.defineProperty(Navigator.prototype, 'vibrate', origVibrate);
  } else {
    Reflect.deleteProperty(Navigator.prototype, 'vibrate');
  }
});

describe('haptics', () => {
  it('does nothing when disabled', () => {
    const vibrate = vi.fn();
    Object.defineProperty(Navigator.prototype, 'vibrate', {
      configurable: true,
      value: vibrate,
    });

    haptics.tap('cookie', false);
    expect(vibrate).not.toHaveBeenCalled();
  });

  it('triggers vibration patterns for every FeedbackKind when enabled', () => {
    const vibrate = vi.fn();
    Object.defineProperty(Navigator.prototype, 'vibrate', {
      configurable: true,
      value: vibrate,
    });

    const kinds: FeedbackKind[] = [
      'cookie',
      'crumb',
      'erase',
      'wrong',
      'hint',
      'undo',
      'win',
      'fail',
    ];
    for (const kind of kinds) {
      haptics.tap(kind, true);
    }

    expect(vibrate).toHaveBeenCalledTimes(kinds.length);
    expect(vibrate).toHaveBeenCalledWith([30, 40, 30]);
    expect(vibrate).toHaveBeenCalledWith([40, 60, 40, 60, 80]);
  });

  it('no-ops cleanly when navigator.vibrate is missing or throws', () => {
    Reflect.deleteProperty(Navigator.prototype, 'vibrate');
    expect(() => haptics.tap('cookie', true)).not.toThrow();

    Object.defineProperty(Navigator.prototype, 'vibrate', {
      configurable: true,
      value: () => {
        throw new Error('blocked');
      },
    });
    expect(() => haptics.tap('wrong', true)).not.toThrow();
  });
});
