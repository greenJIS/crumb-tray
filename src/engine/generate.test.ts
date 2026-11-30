import { describe, expect, it } from 'vitest';
import { attemptPuzzle } from './attempt.ts';
import { GenerationError, generatePuzzle } from './generate.ts';
import { gradePuzzle, matchesTier } from './grade.ts';
import { randomSolution } from './layout.ts';
import { attemptSeed, createRng, levelSeed } from './prng.ts';
import { growRegions } from './regions.ts';
import { isSolved, validatePuzzleShape } from './rules.ts';
import { bankSize, getLevelSeed } from './seedbank.ts';
import { countSolutions } from './solver.ts';
import { TIERS } from './tiers.ts';
import type { TierId } from './types.ts';

const TEST_TIMEOUT_MS = 120_000;
const isFull = import.meta.env.VITE_ENGINE_FULL === '1';

function verifyTierLevels(
  tier: TierId,
  count: number,
  checkPlaced: boolean,
): void {
  const { minSize, maxSize } = TIERS[tier];

  for (let n = 0; n < count; n++) {
    const generated = generatePuzzle(tier, n);

    expect(generated.tier).toBe(tier);
    expect(generated.level).toBe(n);
    expect(generated.attempts).toBeGreaterThanOrEqual(1);
    expect(Number.isInteger(generated.seed)).toBe(true);
    expect(generated.seed).toBeGreaterThanOrEqual(0);
    expect(generated.seed).toBeLessThanOrEqual(0xffffffff);
    expect(generated.seed).toBe(
      attemptSeed(getLevelSeed(tier, n), generated.attempts - 1),
    );

    const { puzzle, grade } = generated;
    expect(puzzle.size).toBeGreaterThanOrEqual(minSize);
    expect(puzzle.size).toBeLessThanOrEqual(maxSize);
    expect(validatePuzzleShape(puzzle)).toBeNull();
    expect(countSolutions(puzzle, 2)).toBe(1);
    expect(matchesTier(grade, tier)).toBe(true);

    if (checkPlaced) {
      const regraded = gradePuzzle(puzzle);
      const solutionCells = puzzle.solution.map(
        (col, row) => row * puzzle.size + col,
      );
      expect(regraded.solved).toBe(true);
      expect(regraded.placed).toEqual(solutionCells);
      expect(grade.placed).toEqual(solutionCells);
    }
  }
}

describe('layout and regions helpers', () => {
  it('randomSolution returns valid non-touching permutations for valid sizes and null for 2 and 3', () => {
    const rng = createRng(12345);
    expect(randomSolution(1, rng)).toEqual([0]);
    expect(randomSolution(2, rng)).toBeNull();
    expect(randomSolution(3, rng)).toBeNull();

    for (const size of [4, 5, 8, 12, 16]) {
      const sol = randomSolution(size, rng);
      expect(sol).not.toBeNull();
      if (sol === null) continue;
      expect(sol).toHaveLength(size);
      expect(new Set(sol).size).toBe(size);
      const regions = growRegions(sol, rng);
      const puzzle = { size, regions, solution: sol };
      expect(validatePuzzleShape(puzzle)).toBeNull();
      const cookies = sol.map((col, row) => row * size + col);
      expect(isSolved(puzzle, cookies)).toBe(true);
    }
  });

  it('attemptPuzzle returns null or a valid tier-matched puzzle', () => {
    let found = false;
    for (let i = 0; i < 10; i++) {
      const seed = attemptSeed(levelSeed('easy', 0), i);
      const result = attemptPuzzle('easy', seed);
      if (result !== null) {
        found = true;
        expect(validatePuzzleShape(result.puzzle)).toBeNull();
        expect(countSolutions(result.puzzle, 2)).toBe(1);
        expect(matchesTier(result.grade, 'easy')).toBe(true);
      }
    }
    expect(found).toBe(true);
  });
});

describe('generatePuzzle', () => {
  it(
    'generates valid unique easy puzzles for levels 0..19',
    () => {
      verifyTierLevels('easy', 20, true);
    },
    TEST_TIMEOUT_MS,
  );

  it(
    'generates valid unique medium puzzles for levels 0..19',
    () => {
      verifyTierLevels('medium', 20, true);
    },
    TEST_TIMEOUT_MS,
  );

  it.skipIf(!isFull)(
    'generates valid unique hard puzzles for levels 0..5',
    () => {
      verifyTierLevels('hard', 6, false);
    },
    TEST_TIMEOUT_MS,
  );

  it.skipIf(!isFull)(
    'generates valid unique expert puzzles for levels 0..2',
    () => {
      verifyTierLevels('expert', 3, false);
    },
    TEST_TIMEOUT_MS,
  );

  it.skipIf(!isFull)(
    'generates valid unique master puzzles for levels 0..2',
    () => {
      verifyTierLevels('master', 3, false);
    },
    TEST_TIMEOUT_MS,
  );

  it(
    'throws GenerationError when shouldStop returns true immediately or mid-run',
    () => {
      expect(() =>
        generatePuzzle('easy', 0, { shouldStop: () => true }),
      ).toThrow(GenerationError);

      let multiAttemptEasy: number | null = null;
      const easyStart = bankSize('easy');
      for (let n = easyStart; n < easyStart + 100; n++) {
        if (generatePuzzle('easy', n).attempts >= 2) {
          multiAttemptEasy = n;
          break;
        }
      }
      expect(multiAttemptEasy).not.toBeNull();
      if (multiAttemptEasy === null) return;

      let calls = 0;
      expect(() =>
        generatePuzzle('easy', multiAttemptEasy, {
          shouldStop: () => ++calls >= 2,
        }),
      ).toThrow(GenerationError);
      expect(calls).toBe(2);
    },
    TEST_TIMEOUT_MS,
  );

  it(
    'throws GenerationError when maxAttempts: 1 is exhausted on a level needing more attempts',
    () => {
      let multiAttemptLevel: number | null = null;
      const mediumStart = bankSize('medium');
      for (let n = mediumStart; n < mediumStart + 100; n++) {
        const result = generatePuzzle('medium', n);
        if (result.attempts > 1) {
          multiAttemptLevel = n;
          break;
        }
      }

      expect(multiAttemptLevel).not.toBeNull();
      if (multiAttemptLevel === null) return;

      expect(() =>
        generatePuzzle('medium', multiAttemptLevel, { maxAttempts: 1 }),
      ).toThrow(GenerationError);
    },
    TEST_TIMEOUT_MS,
  );
});
