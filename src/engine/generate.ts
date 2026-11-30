import { attemptPuzzle } from './attempt.ts';
import type { Grade } from './grade.ts';
import { attemptSeed } from './prng.ts';
import { getLevelSeed } from './seedbank.ts';
import type { Puzzle, TierId } from './types.ts';

export interface GeneratedPuzzle {
  readonly puzzle: Puzzle;
  readonly tier: TierId;
  readonly level: number;
  readonly seed: number;
  readonly attempts: number;
  readonly grade: Grade;
}

export class GenerationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GenerationError';
  }
}

export interface GenerateOptions {
  maxAttempts?: number;
  shouldStop?: () => boolean;
}

const DEFAULT_MAX_ATTEMPTS = 1000;

/**
 * Generates a deterministic, unique, tier-matched puzzle for `(tier, n)` within `maxAttempts`.
 */
export function generatePuzzle(
  tier: TierId,
  n: number,
  options?: GenerateOptions,
): GeneratedPuzzle {
  const maxAttempts = options?.maxAttempts ?? DEFAULT_MAX_ATTEMPTS;
  const shouldStop = options?.shouldStop;
  const baseSeed = getLevelSeed(tier, n);

  for (let i = 0; i < maxAttempts; i++) {
    if (shouldStop?.()) {
      throw new GenerationError(
        `Puzzle generation stopped for ${tier} level ${n} at attempt ${i + 1}`,
      );
    }

    const seed = attemptSeed(baseSeed, i);
    const candidate = attemptPuzzle(tier, seed);
    if (candidate !== null) {
      return {
        puzzle: candidate.puzzle,
        tier,
        level: n,
        seed,
        attempts: i + 1,
        grade: candidate.grade,
      };
    }
  }

  throw new GenerationError(
    `Failed to generate ${tier} puzzle for level ${n} within ${maxAttempts} attempts`,
  );
}
