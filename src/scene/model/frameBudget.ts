export interface FrameBudgetOptions {
  readonly windowSize?: number;
  readonly warmupSamples?: number;
  readonly slowFrameMs?: number;
  readonly maxSampleMs?: number;
}

export interface FrameBudget {
  record(deltaMs: number): boolean;
  reset(): void;
  readonly dropped: boolean;
}

const DEFAULT_WINDOW_SIZE = 12;
const DEFAULT_WARMUP_SAMPLES = 2;
const DEFAULT_SLOW_FRAME_MS = 24;
const DEFAULT_MAX_SAMPLE_MS = 250;

export function createFrameBudget(
  options: FrameBudgetOptions = {},
): FrameBudget {
  const windowSize = Math.max(1, options.windowSize ?? DEFAULT_WINDOW_SIZE);
  const warmupSamples = Math.max(
    0,
    options.warmupSamples ?? DEFAULT_WARMUP_SAMPLES,
  );
  const slowFrameMs = options.slowFrameMs ?? DEFAULT_SLOW_FRAME_MS;
  const maxSampleMs = options.maxSampleMs ?? DEFAULT_MAX_SAMPLE_MS;

  const samples = new Array<number>(windowSize).fill(0);
  let cursor = 0;
  let count = 0;
  let sum = 0;
  let warmupRemaining = warmupSamples;
  let hasDropped = false;

  return {
    get dropped() {
      return hasDropped;
    },
    record(deltaMs: number): boolean {
      if (hasDropped) return true;
      if (!Number.isFinite(deltaMs) || deltaMs <= 0 || deltaMs > maxSampleMs) {
        return false;
      }
      if (warmupRemaining > 0) {
        warmupRemaining -= 1;
        return false;
      }

      if (count === windowSize) {
        sum -= samples[cursor];
      } else {
        count += 1;
      }
      samples[cursor] = deltaMs;
      sum += deltaMs;
      cursor = (cursor + 1) % windowSize;

      if (count === windowSize && sum / windowSize > slowFrameMs) {
        hasDropped = true;
      }
      return hasDropped;
    },
    reset(): void {
      samples.fill(0);
      cursor = 0;
      count = 0;
      sum = 0;
      warmupRemaining = warmupSamples;
      hasDropped = false;
    },
  };
}
