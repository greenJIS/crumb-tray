import {
  type Candidates,
  collectContradictingUnits,
  eliminate,
  hasContradiction,
  isComplete,
  placeCookie,
} from '../candidates.ts';
import type { Step } from './index.ts';
import { findLevel1 } from './level1.ts';
import { findLevel2 } from './level2.ts';
import { findSubset } from './subsets.ts';

function propagateLevel2(c: Candidates): Candidates {
  let current = c;
  while (!isComplete(current) && !hasContradiction(current)) {
    const step = findLevel1(current) ?? findLevel2(current);
    if (step === null) break;
    current =
      step.place !== null
        ? placeCookie(current, step.place)
        : eliminate(current, step.eliminate);
  }
  return current;
}

export function findLevel5(c: Candidates): Step | null {
  const { size, regions, open } = c;
  if (!Number.isInteger(size) || size <= 0) return null;
  const total = size * size;
  if (open.length !== total || regions.length !== total) return null;

  const subsetStep = findSubset(c, 4);
  if (subsetStep !== null) return subsetStep;

  if (hasContradiction(c)) return null;

  for (let cell = 0; cell < total; cell++) {
    if (!open[cell]) continue;
    const after = propagateLevel2(placeCookie(c, cell));
    if (!hasContradiction(after)) continue;

    const contradicting = collectContradictingUnits(after);
    return {
      level: 5,
      technique: 'contradiction',
      place: null,
      eliminate: [cell],
      regions: contradicting.regions,
      lines: contradicting.lines,
    };
  }

  return null;
}
