import { TIER_IDS, TIERS } from './tiers.ts';
import type { TierId } from './types.ts';

export interface Rng {
  next(): number;
  int(maxExclusive: number): number;
  shuffle<T>(items: readonly T[]): T[];
}

function mix32(x: number): number {
  let h = x >>> 0;
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b) >>> 0;
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35) >>> 0;
  h ^= h >>> 16;
  return h >>> 0;
}

function hashCombine(h: number, value: number): number {
  return mix32((h ^ mix32(((value >>> 0) + 0x9e3779b9) >>> 0)) >>> 0);
}

function hashUint53(base: number, n: number): number {
  const lo = n >>> 0;
  const hi = Math.floor(n / 0x100000000) >>> 0;
  return hashCombine(hashCombine(base, hi), lo);
}

function assertNonNegativeSafeInt(value: number, label: string): void {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(
      `${label} must be a non-negative safe integer, got ${value}`,
    );
  }
}

/**
 * Mulberry32 32-bit seeded PRNG.
 */
export function createRng(seed: number): Rng {
  let state = seed >>> 0;

  function next(): number {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  function int(maxExclusive: number): number {
    if (!Number.isInteger(maxExclusive) || maxExclusive <= 0) {
      throw new RangeError(
        `maxExclusive must be a positive integer, got ${maxExclusive}`,
      );
    }
    return Math.floor(next() * maxExclusive);
  }

  function shuffle<T>(items: readonly T[]): T[] {
    const result = items.slice();
    for (let i = result.length - 1; i > 0; i -= 1) {
      const j = int(i + 1);
      const tmp = result[i];
      result[i] = result[j];
      result[j] = tmp;
    }
    return result;
  }

  return { next, int, shuffle };
}

/**
 * Level index offset partitioning pre-vetted banked seeds from runtime fallback levels.
 */
export const BANK_DOMAIN = 2 ** 40;

/**
 * Derive an unsigned 32-bit seed from a tier and non-negative safe integer level index.
 */
export function levelSeed(tier: TierId, n: number): number {
  assertNonNegativeSafeInt(n, 'level number');
  const tierIndex = TIER_IDS.indexOf(tier);
  if (tierIndex < 0) {
    throw new RangeError(`unknown tier: ${String(tier)}`);
  }

  const base = mix32((tierIndex + 0x9e3779b9) >>> 0);
  return hashUint53(base, n);
}

export function sizeForSeed(tier: TierId, seed: number): number {
  const { minSize, maxSize } = TIERS[tier];
  return minSize + createRng(seed).int(maxSize - minSize + 1);
}

export function attemptSeed(seed: number, attempt: number): number {
  assertNonNegativeSafeInt(attempt, 'attempt');
  const base = seed >>> 0;
  if (attempt === 0) {
    return base;
  }
  return hashUint53(base, attempt);
}
