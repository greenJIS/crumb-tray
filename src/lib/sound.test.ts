import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type FeedbackKind, sound } from './sound.ts';

interface MockParam {
  value: number;
  setValueAtTime: ReturnType<typeof vi.fn>;
  exponentialRampToValueAtTime: ReturnType<typeof vi.fn>;
}

function makeParam(): MockParam {
  return {
    value: 0,
    setValueAtTime: vi.fn(),
    exponentialRampToValueAtTime: vi.fn(),
  };
}

function createMockContext(state: AudioContextState = 'running') {
  const gains: { gain: MockParam; connect: ReturnType<typeof vi.fn> }[] = [];
  const oscillators: {
    type: OscillatorType;
    frequency: MockParam;
    connect: ReturnType<typeof vi.fn>;
    start: ReturnType<typeof vi.fn>;
    stop: ReturnType<typeof vi.fn>;
  }[] = [];
  const buffers: Float32Array[] = [];

  const ctx = {
    state,
    currentTime: 1.5,
    sampleRate: 44100,
    destination: {},
    resume: vi.fn(() => Promise.resolve()),
    createGain: vi.fn(() => {
      const node = { gain: makeParam(), connect: vi.fn() };
      gains.push(node);
      return node;
    }),
    createOscillator: vi.fn(() => {
      const osc = {
        type: 'sine' as OscillatorType,
        frequency: makeParam(),
        connect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
      };
      oscillators.push(osc);
      return osc;
    }),
    createBiquadFilter: vi.fn(() => ({
      type: 'lowpass' as BiquadFilterType,
      Q: makeParam(),
      frequency: makeParam(),
      connect: vi.fn(),
    })),
    createBuffer: vi.fn((_ch: number, len: number) => {
      const data = new Float32Array(len);
      buffers.push(data);
      return { getChannelData: () => data };
    }),
    createBufferSource: vi.fn(() => ({
      buffer: null as unknown,
      connect: vi.fn(),
      start: vi.fn(),
      stop: vi.fn(),
    })),
  };

  return {
    ctx: ctx as unknown as AudioContext,
    raw: ctx,
    gains,
    oscillators,
    buffers,
  };
}

beforeEach(() => {
  sound.setAudioContext(null);
});

afterEach(() => {
  sound.setAudioContext(null);
  vi.restoreAllMocks();
});

describe('sound', () => {
  it('does not play or create AudioContext when muted, volume <= 0, or NaN', () => {
    const ctor = vi.fn();
    vi.stubGlobal('AudioContext', ctor);

    sound.play('cookie', { sound: false, volume: 80 });
    sound.play('cookie', { sound: true, volume: 0 });
    sound.play('cookie', { sound: true, volume: -10 });
    sound.play('cookie', { sound: true, volume: Number.NaN });

    expect(ctor).not.toHaveBeenCalled();
    expect(sound.getAudioContext()).toBeNull();
  });

  it('lazily constructs and caches AudioContext, replacing closed or throwing safely', () => {
    const mock = createMockContext();
    const ctor = vi.fn(function () {
      return mock.ctx;
    });
    vi.stubGlobal('AudioContext', ctor);

    sound.play('cookie', { sound: true, volume: 60 });
    sound.play('crumb', { sound: true, volume: 60 });
    expect(ctor).toHaveBeenCalledTimes(1);
    expect(sound.getAudioContext()).toBe(mock.ctx);

    const freshMock = createMockContext();
    (mock.raw as { state: AudioContextState }).state = 'closed';
    const freshCtor = vi.fn(function () {
      return freshMock.ctx;
    });
    vi.stubGlobal('AudioContext', freshCtor);
    sound.play('cookie', { sound: true, volume: 60 });
    expect(freshCtor).toHaveBeenCalledTimes(1);
    expect(sound.getAudioContext()).toBe(freshMock.ctx);

    sound.setAudioContext(null);
    vi.stubGlobal(
      'AudioContext',
      vi.fn(function () {
        throw new Error('blocked');
      }),
    );
    expect(() =>
      sound.play('cookie', { sound: true, volume: 60 }),
    ).not.toThrow();
  });

  it('plays all eight FeedbackKind events and scales gain by volume', () => {
    const mock = createMockContext();
    sound.setAudioContext(mock.ctx);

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
      sound.play(kind, { sound: true, volume: 100 });
    }

    expect(mock.raw.createGain.mock.calls.length).toBeGreaterThanOrEqual(
      kinds.length,
    );
    expect(mock.oscillators.length).toBeGreaterThan(0);

    const loudPeak = Math.max(
      ...mock.gains.map((g) =>
        Number(g.gain.exponentialRampToValueAtTime.mock.calls[0]?.[0] ?? 0),
      ),
    );

    const quietMock = createMockContext();
    sound.setAudioContext(quietMock.ctx);
    sound.play('wrong', { sound: true, volume: 20 });
    const quietPeak = Math.max(
      ...quietMock.gains.map((g) =>
        Number(g.gain.exponentialRampToValueAtTime.mock.calls[0]?.[0] ?? 0),
      ),
    );
    expect(quietPeak).toBeLessThan(loudPeak);
  });

  it('resumes a suspended AudioContext and reuses the noise buffer', () => {
    const mock = createMockContext('suspended');
    sound.setAudioContext(mock.ctx);

    sound.play('cookie', { sound: true, volume: 60 });
    sound.play('crumb', { sound: true, volume: 60 });

    expect(mock.raw.resume).toHaveBeenCalledTimes(2);
    expect(mock.raw.createBuffer).toHaveBeenCalledTimes(1);
    expect(mock.buffers[0]?.some((v) => v !== 0)).toBe(true);
  });

  it('swallows AudioContext errors and rejected resume() promises without throwing', async () => {
    const mock = createMockContext('suspended');
    const unhandled: unknown[] = [];
    const onUnhandled = (reason: unknown) => {
      unhandled.push(reason);
    };
    process.on('unhandledRejection', onUnhandled);
    try {
      mock.raw.resume.mockImplementation(() =>
        Promise.reject(new Error('autoplay blocked')),
      );
      sound.setAudioContext(mock.ctx);

      expect(() =>
        sound.play('cookie', { sound: true, volume: 60 }),
      ).not.toThrow();
      await new Promise((r) => setTimeout(r, 0));
      expect(unhandled).toEqual([]);

      mock.raw.createGain.mockImplementation(() => {
        throw new Error('audio blocked');
      });
      expect(() =>
        sound.play('win', { sound: true, volume: 60 }),
      ).not.toThrow();
    } finally {
      process.off('unhandledRejection', onUnhandled);
    }
  });
});
