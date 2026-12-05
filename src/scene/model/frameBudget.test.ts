import { describe, expect, it } from 'vitest';
import { createFrameBudget } from './frameBudget.ts';

describe('createFrameBudget', () => {
  it('stays false at 60 fps (16.7 ms frames)', () => {
    const budget = createFrameBudget();
    for (let i = 0; i < 30; i += 1) {
      expect(budget.record(16.7)).toBe(false);
    }
    expect(budget.dropped).toBe(false);
  });

  it('ignores warmup samples and outlier gaps above maxSampleMs', () => {
    const budget = createFrameBudget({
      warmupSamples: 2,
      windowSize: 4,
      slowFrameMs: 24,
      maxSampleMs: 250,
    });

    // Two slow warmup frames (shader compile) must not trigger drop.
    expect(budget.record(80)).toBe(false);
    expect(budget.record(80)).toBe(false);

    // Tab switch / idle gap > 250 ms is ignored.
    expect(budget.record(1200)).toBe(false);

    // Non-positive or NaN samples are ignored.
    expect(budget.record(0)).toBe(false);
    expect(budget.record(-10)).toBe(false);
    expect(budget.record(Number.NaN)).toBe(false);

    // Four normal frames keep dropped false.
    for (let i = 0; i < 4; i += 1) {
      expect(budget.record(16.7)).toBe(false);
    }
    expect(budget.dropped).toBe(false);
  });

  it('drops once when rolling window average exceeds slowFrameMs and supports reset', () => {
    const budget = createFrameBudget({
      warmupSamples: 1,
      windowSize: 4,
      slowFrameMs: 24,
    });

    // Warmup
    expect(budget.record(50)).toBe(false);

    // 3 slow frames < windowSize -> not yet
    expect(budget.record(30)).toBe(false);
    expect(budget.record(30)).toBe(false);
    expect(budget.record(30)).toBe(false);
    // 4th slow frame fills window (avg 30 > 24) -> drops
    expect(budget.record(30)).toBe(true);
    expect(budget.dropped).toBe(true);

    // Subsequent calls remain dropped until reset
    expect(budget.record(16)).toBe(true);

    budget.reset();
    expect(budget.dropped).toBe(false);
    expect(budget.record(16)).toBe(false);
  });
});
