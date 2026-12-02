export type FeedbackKind =
  'cookie' | 'crumb' | 'erase' | 'wrong' | 'hint' | 'undo' | 'win' | 'fail';

export interface SoundOptions {
  readonly sound?: boolean;
  readonly volume?: number;
}

interface PartialVoice {
  readonly kind: 'partial';
  readonly freq: number;
  readonly peak: number;
  readonly dur: number;
  readonly type?: OscillatorType;
  readonly glideTo?: number;
  readonly glideDur?: number;
  readonly delay?: number;
}

interface NoiseVoice {
  readonly kind: 'noise';
  readonly freq: number;
  readonly q: number;
  readonly peak: number;
  readonly dur: number;
  readonly sweepTo?: number;
  readonly delay?: number;
}

type Voice = PartialVoice | NoiseVoice;

function pluck(freq: number, delay = 0, dur = 0.4, level = 1): Voice[] {
  const peak = 0.28 * level;
  return [
    { kind: 'partial', freq, peak, dur, delay },
    {
      kind: 'partial',
      freq: freq * 4,
      peak: peak * 0.25,
      dur: dur * 0.22,
      delay,
    },
    {
      kind: 'noise',
      freq: freq * 3,
      q: 1.2,
      peak: peak * 0.22,
      dur: 0.02,
      delay,
    },
  ];
}

function chime(freq: number, delay = 0, dur = 0.8, level = 1): Voice[] {
  const peak = 0.18 * level;
  return [
    { kind: 'partial', freq, peak, dur, delay },
    {
      kind: 'partial',
      freq: freq * 2.76,
      peak: peak * 0.32,
      dur: dur * 0.5,
      delay,
    },
  ];
}

const C5 = 523.25;
const E5 = 659.25;
const G5 = 783.99;
const A5 = 880;
const C6 = 1046.5;
const G6 = 1568;

const SOUND_SPECS: Record<FeedbackKind, readonly Voice[]> = {
  cookie: [
    {
      kind: 'partial',
      freq: 760,
      peak: 0.28,
      dur: 0.075,
      glideTo: 510,
      glideDur: 0.045,
    },
    { kind: 'noise', freq: 1350, q: 2, peak: 0.11, dur: 0.025 },
  ],
  crumb: [
    { kind: 'noise', freq: 3100, q: 3, peak: 0.09, dur: 0.018 },
    { kind: 'partial', freq: 1850, peak: 0.06, dur: 0.03 },
  ],
  erase: [
    {
      kind: 'noise',
      freq: 3000,
      q: 1.1,
      peak: 0.13,
      dur: 0.12,
      sweepTo: 1100,
    },
  ],
  wrong: [
    {
      kind: 'partial',
      freq: 155,
      peak: 0.38,
      dur: 0.22,
      glideTo: 88,
      glideDur: 0.16,
    },
    {
      kind: 'partial',
      freq: 311,
      peak: 0.1,
      dur: 0.15,
      type: 'triangle',
      glideTo: 220,
      glideDur: 0.13,
      delay: 0.01,
    },
    { kind: 'noise', freq: 400, q: 1, peak: 0.1, dur: 0.04 },
  ],
  hint: [...chime(C6, 0, 0.85, 0.9), ...chime(G6, 0.1, 0.95, 0.8)],
  undo: [
    {
      kind: 'partial',
      freq: 440,
      peak: 0.14,
      dur: 0.07,
      glideTo: 620,
      glideDur: 0.05,
    },
  ],
  win: [
    ...[C5, E5, G5, A5, C6].flatMap((f, i) => pluck(f, 0.22 + i * 0.1, 0.45)),
    ...chime(C6, 0.72, 1.3),
    ...chime(G6, 0.78, 1.3, 0.7),
  ],
  fail: [392, 349.23, 293.66].flatMap((f, i) =>
    pluck(f, 0.2 + i * 0.18, 0.65, 0.8),
  ),
};

let audioCtx: AudioContext | null = null;
const noiseBuffers = new WeakMap<AudioContext, AudioBuffer>();

function getOrCreateContext(): AudioContext | null {
  if (audioCtx !== null && audioCtx.state !== 'closed') return audioCtx;
  audioCtx = null;
  if (
    typeof window === 'undefined' ||
    typeof window.AudioContext !== 'function'
  ) {
    return null;
  }
  try {
    audioCtx = new window.AudioContext();
    return audioCtx;
  } catch {
    return null;
  }
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  const cached = noiseBuffers.get(ctx);
  if (cached !== undefined) return cached;

  const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  // Deterministic LCG avoids Math.random while producing flat white noise.
  let seed = 0x6d2b79f5;
  for (let i = 0; i < data.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    data[i] = (seed / 0xffffffff) * 2 - 1;
  }
  noiseBuffers.set(ctx, buffer);
  return buffer;
}

export const sound = {
  setAudioContext(ctx: AudioContext | null): void {
    audioCtx = ctx;
  },

  getAudioContext(): AudioContext | null {
    return audioCtx;
  },

  play(kind: FeedbackKind, opts?: SoundOptions): void {
    const enabled = opts?.sound ?? true;
    const volumePercent = opts?.volume ?? 60;
    if (!enabled || !Number.isFinite(volumePercent) || volumePercent <= 0) {
      return;
    }
    if (typeof window === 'undefined') return;

    const ctx = getOrCreateContext();
    if (ctx === null) return;

    try {
      if (ctx.state === 'suspended') {
        void Promise.resolve(ctx.resume()).catch(() => {});
      }

      const master = Math.min(1, volumePercent / 100);
      const noise = getNoiseBuffer(ctx);

      for (const voice of SOUND_SPECS[kind]) {
        const t = ctx.currentTime + (voice.delay ?? 0);
        const gain = ctx.createGain();
        const peak = Math.max(0.0002, voice.peak * master);
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(
          peak,
          t + (voice.kind === 'noise' ? 0.003 : 0.004),
        );
        gain.gain.exponentialRampToValueAtTime(0.0001, t + voice.dur);
        gain.connect(ctx.destination);

        if (voice.kind === 'partial') {
          const osc = ctx.createOscillator();
          osc.type = voice.type ?? 'sine';
          osc.frequency.setValueAtTime(voice.freq, t);
          if (voice.glideTo !== undefined) {
            osc.frequency.exponentialRampToValueAtTime(
              voice.glideTo,
              t + (voice.glideDur ?? 0.05),
            );
          }
          osc.connect(gain);
          osc.start(t);
          osc.stop(t + voice.dur + 0.03);
        } else {
          const src = ctx.createBufferSource();
          const filter = ctx.createBiquadFilter();
          src.buffer = noise;
          filter.type = 'bandpass';
          filter.Q.value = voice.q;
          filter.frequency.setValueAtTime(voice.freq, t);
          if (voice.sweepTo !== undefined) {
            filter.frequency.exponentialRampToValueAtTime(
              voice.sweepTo,
              t + voice.dur,
            );
          }
          src.connect(filter);
          filter.connect(gain);
          src.start(t);
          src.stop(t + voice.dur + 0.02);
        }
      }
    } catch {
      // Ignore Web Audio runtime or autoplay failures.
    }
  },
};
