import {
  type Candidates,
  eliminate,
  hasContradiction,
  isComplete,
  placeCookie,
} from '../candidates.ts';
import type { Step } from './index.ts';
import { findLevel1 } from './level1.ts';
import { findLevel2 } from './level2.ts';
import { findSubset } from './subsets.ts';

function collectContradictingUnits(c: Candidates): {
  regions: number[];
  lines: string[];
} {
  const { size, regions, open, placed } = c;
  const total = size * size;

  const rowHasCookie = new Uint8Array(size);
  const colHasCookie = new Uint8Array(size);
  const regionHasCookie = new Uint8Array(size);

  for (const cell of placed) {
    if (!Number.isInteger(cell) || cell < 0 || cell >= total) continue;
    rowHasCookie[Math.floor(cell / size)] = 1;
    colHasCookie[cell % size] = 1;
    const reg = regions[cell];
    if (reg >= 0 && reg < size) {
      regionHasCookie[reg] = 1;
    }
  }

  const rowHasOpen = new Uint8Array(size);
  const colHasOpen = new Uint8Array(size);
  const regionHasOpen = new Uint8Array(size);

  for (let i = 0; i < total; i++) {
    if (!open[i]) continue;
    rowHasOpen[Math.floor(i / size)] = 1;
    colHasOpen[i % size] = 1;
    const reg = regions[i];
    if (reg >= 0 && reg < size) {
      regionHasOpen[reg] = 1;
    }
  }

  const outRegions: number[] = [];
  const outLines: string[] = [];

  for (let i = 0; i < size; i++) {
    if (regionHasCookie[i] === 0 && regionHasOpen[i] === 0) {
      outRegions.push(i);
    }
    if (rowHasCookie[i] === 0 && rowHasOpen[i] === 0) {
      outLines.push(`row:${i}`);
    }
    if (colHasCookie[i] === 0 && colHasOpen[i] === 0) {
      outLines.push(`col:${i}`);
    }
  }

  return { regions: outRegions, lines: outLines };
}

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
