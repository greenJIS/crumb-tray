import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import process from 'node:process';
import { describe, expect, it } from 'vitest';
import { generatePuzzle } from './generate.ts';
import { matchesTier } from './grade.ts';
import { BANK_DOMAIN as PRNG_BANK_DOMAIN, levelSeed } from './prng.ts';
import { validatePuzzleShape } from './rules.ts';
import { BANK_DOMAIN, bankSize, getLevelSeed } from './seedbank.ts';
import { countSolutions } from './solver.ts';
import { TIER_IDS } from './tiers.ts';
import type { TierId } from './types.ts';

const TEST_TIMEOUT_MS = 120_000;
const EXPECTED_BANK_SIZE = 300;
const isFull = import.meta.env.VITE_ENGINE_FULL === '1';

function readBankJson(tier: TierId): number[] {
  const filePath = resolve(
    process.cwd(),
    'src/engine/seedbank',
    `${tier}.json`,
  );
  const parsed: unknown = JSON.parse(readFileSync(filePath, 'utf8'));
  expect(Array.isArray(parsed)).toBe(true);
  return parsed as number[];
}

function verifyBankedLevels(tier: TierId, count: number): void {
  for (let i = 0; i < count; i++) {
    const generated = generatePuzzle(tier, i);
    expect(generated.tier).toBe(tier);
    expect(generated.level).toBe(i);
    expect(generated.attempts).toBe(1);
    expect(generated.seed).toBe(getLevelSeed(tier, i));
    expect(validatePuzzleShape(generated.puzzle)).toBeNull();
    expect(countSolutions(generated.puzzle, 2)).toBe(1);
    expect(matchesTier(generated.grade, tier)).toBe(true);
  }
}

describe('seedbank', () => {
  it('exposes BANK_DOMAIN and parses each tier JSON as unique uint32 seeds', () => {
    expect(BANK_DOMAIN).toBe(2 ** 40);
    expect(BANK_DOMAIN).toBe(PRNG_BANK_DOMAIN);

    for (const tier of TIER_IDS) {
      const seeds = readBankJson(tier);
      expect(seeds.length).toBe(EXPECTED_BANK_SIZE);
      expect(bankSize(tier)).toBe(seeds.length);

      const unique = new Set<number>();
      for (const seed of seeds) {
        expect(Number.isInteger(seed)).toBe(true);
        expect(seed).toBeGreaterThanOrEqual(0);
        expect(seed).toBeLessThanOrEqual(0xffffffff);
        unique.add(seed);
      }
      expect(unique.size).toBe(seeds.length);
    }
  });

  it('getLevelSeed returns banked seeds inside bankSize and levelSeed beyond it', () => {
    for (const tier of TIER_IDS) {
      const seeds = readBankJson(tier);
      const size = bankSize(tier);
      expect(size).toBe(seeds.length);

      for (let i = 0; i < size; i++) {
        expect(getLevelSeed(tier, i)).toBe(seeds[i]);
      }

      for (const n of [size, size + 1, 5000, 2 ** 32 + 5]) {
        expect(getLevelSeed(tier, n)).toBe(levelSeed(tier, n));
      }

      expect(() => getLevelSeed(tier, -1)).toThrow(RangeError);
      expect(() => getLevelSeed(tier, 1.5)).toThrow(RangeError);
    }
  });

  it('keeps all banked seeds disjoint from levelSeed(tier, 0..5000)', () => {
    for (const tier of TIER_IDS) {
      const banked = new Set(readBankJson(tier));
      for (let n = 0; n <= 5000; n++) {
        expect(banked.has(levelSeed(tier, n))).toBe(false);
      }
    }
  });

  it(
    'generates the first 5 banked levels of every tier in 1 attempt matching the tier',
    () => {
      for (const tier of TIER_IDS) {
        verifyBankedLevels(tier, 5);
      }
    },
    TEST_TIMEOUT_MS,
  );

  for (const tier of TIER_IDS) {
    it.skipIf(!isFull)(
      `generates all banked ${tier} levels in 1 attempt matching the tier`,
      () => {
        verifyBankedLevels(tier, bankSize(tier));
      },
      TEST_TIMEOUT_MS,
    );
  }
});
