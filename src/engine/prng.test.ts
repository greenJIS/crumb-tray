import { describe, expect, it } from 'vitest';
import { attemptSeed, createRng, levelSeed, sizeForSeed } from './prng.ts';
import { TIER_IDS, TIERS } from './tiers.ts';

describe('createRng', () => {
  it('produces identical first 5 next() values for the same seed', () => {
    const a = createRng(42);
    const b = createRng(42);
    const seqA = Array.from({ length: 5 }, () => a.next());
    const seqB = Array.from({ length: 5 }, () => b.next());

    expect(seqA).toEqual(seqB);
    for (const v of seqA) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('produces different sequences for seeds 1 and 2', () => {
    const a = createRng(1);
    const b = createRng(2);
    const seqA = Array.from({ length: 5 }, () => a.next());
    const seqB = Array.from({ length: 5 }, () => b.next());

    expect(seqA).not.toEqual(seqB);
  });

  it('keeps int(7) within 0..6 over 1000 draws', () => {
    const rng = createRng(99);
    const seen = new Set<number>();
    for (let i = 0; i < 1000; i += 1) {
      const value = rng.int(7);
      expect(Number.isInteger(value)).toBe(true);
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(7);
      seen.add(value);
    }
    expect(seen.size).toBe(7);
  });

  it('shuffles without mutating input and preserves all elements', () => {
    const rng = createRng(7);
    const original = [1, 2, 3, 4, 5, 6, 7, 8];
    const snapshot = [...original];
    const shuffled = rng.shuffle(original);

    expect(original).toEqual(snapshot);
    expect(shuffled).not.toBe(original);
    expect([...shuffled].sort((x, y) => x - y)).toEqual(original);
  });

  it('matches pinned golden outputs for createRng(12345)', () => {
    const rng = createRng(12345);
    expect([rng.next(), rng.next(), rng.next()]).toEqual([
      0.9797282677609473, 0.3067522644996643, 0.484205421525985,
    ]);
  });
});

describe('levelSeed', () => {
  it('is deterministic and separates tiers', () => {
    const first = levelSeed('easy', 0);
    const second = levelSeed('easy', 0);
    const medium = levelSeed('medium', 0);

    expect(first).toBe(second);
    expect(first).not.toBe(medium);
  });

  it('accepts 0, 2**32 + 5, and Number.MAX_SAFE_INTEGER as unsigned 32-bit ints', () => {
    const inputs = [0, 2 ** 32 + 5, Number.MAX_SAFE_INTEGER];
    for (const n of inputs) {
      const seed = levelSeed('hard', n);
      expect(Number.isInteger(seed)).toBe(true);
      expect(seed).toBeGreaterThanOrEqual(0);
      expect(seed).toBeLessThanOrEqual(0xffffffff);
    }
    expect(levelSeed('hard', 2 ** 32 + 5)).not.toBe(levelSeed('hard', 5));
  });

  it('throws RangeError for -1 and 1.5', () => {
    expect(() => levelSeed('easy', -1)).toThrow(RangeError);
    expect(() => levelSeed('easy', 1.5)).toThrow(RangeError);
  });
});

describe('sizeForSeed', () => {
  it('stays inside each tier range and hits both ends over 500 seeds', () => {
    for (const tier of TIER_IDS) {
      const { minSize, maxSize } = TIERS[tier];
      const seen = new Set<number>();
      for (let i = 0; i < 500; i += 1) {
        const size = sizeForSeed(tier, i);
        expect(size).toBeGreaterThanOrEqual(minSize);
        expect(size).toBeLessThanOrEqual(maxSize);
        seen.add(size);
      }
      expect(seen.has(minSize)).toBe(true);
      expect(seen.has(maxSize)).toBe(true);
    }
  });
});

describe('attemptSeed', () => {
  it('returns seed unchanged for attempt 0 and mixes subsequent attempts', () => {
    const base = levelSeed('expert', 12);
    expect(attemptSeed(base, 0)).toBe(base);
    expect(attemptSeed(base, 1)).not.toBe(base);
    expect(attemptSeed(base, 2)).not.toBe(attemptSeed(base, 1));
  });
});
