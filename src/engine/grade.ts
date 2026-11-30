import { initialCandidates, isComplete } from './candidates.ts';
import { applyStep, findStep } from './techniques/index.ts';
import { TIERS } from './tiers.ts';
import type { Layout, TechniqueLevel, TierId } from './types.ts';

export interface Grade {
  readonly solved: boolean;
  readonly hardest: TechniqueLevel | 0;
  readonly counts: Record<TechniqueLevel, number>;
  readonly placed: readonly number[];
}

export function gradePuzzle(layout: Layout): Grade {
  let c = initialCandidates(layout);
  const counts: Record<TechniqueLevel, number> = {
    1: 0,
    2: 0,
    3: 0,
    4: 0,
    5: 0,
  };
  let hardest: TechniqueLevel | 0 = 0;

  while (!isComplete(c)) {
    const step = findStep(c, 5);
    if (step === null) break;
    counts[step.level]++;
    if (step.level > hardest) {
      hardest = step.level;
    }
    c = applyStep(c, step);
  }

  return {
    solved: isComplete(c),
    hardest,
    counts,
    placed: [...c.placed].sort((a, b) => a - b),
  };
}

export function matchesTier(grade: Grade, tier: TierId): boolean {
  if (!grade.solved) return false;
  const config = TIERS[tier];
  if (!config) return false;
  if (grade.hardest !== config.techniqueLevel) return false;
  if (tier === 'master' && grade.counts[5] > 2) return false;
  return true;
}
