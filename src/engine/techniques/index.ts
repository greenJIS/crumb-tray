import {
  type Candidates,
  eliminate,
  isComplete,
  placeCookie,
} from '../candidates.ts';
import type { TechniqueLevel } from '../types.ts';
import { findLevel1 } from './level1.ts';
import { findLevel2 } from './level2.ts';
import { findLevel5 } from './level5.ts';
import { findLevel3, findLevel4 } from './subsets.ts';

export type TechniqueName =
  | 'single-in-region'
  | 'single-in-row'
  | 'single-in-column'
  | 'region-in-line'
  | 'line-in-region'
  | 'adjacent-block'
  | 'subset-2'
  | 'subset-3'
  | 'subset-4'
  | 'contradiction';

export interface Step {
  readonly level: TechniqueLevel;
  readonly technique: TechniqueName;
  readonly place: number | null;
  readonly eliminate: readonly number[];
  readonly regions: readonly number[];
  readonly lines: readonly string[];
}

export type LevelFinder = (c: Candidates) => Step | null;

const LEVEL_FINDERS: readonly LevelFinder[] = [
  findLevel1,
  findLevel2,
  findLevel3,
  findLevel4,
  findLevel5,
];

export function findStep(c: Candidates, maxLevel: TechniqueLevel): Step | null {
  if (isComplete(c)) return null;

  const limit = Math.min(maxLevel, LEVEL_FINDERS.length);
  for (let i = 0; i < limit; i++) {
    const step = LEVEL_FINDERS[i](c);
    if (step !== null) {
      return step;
    }
  }
  return null;
}

export function applyStep(c: Candidates, step: Step): Candidates {
  if (step.place !== null) {
    return placeCookie(c, step.place);
  }
  return eliminate(c, step.eliminate);
}
