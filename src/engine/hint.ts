import {
  type Candidates,
  initialCandidates,
  isComplete,
  placeCookie,
} from './candidates.ts';
import { violations } from './rules.ts';
import { findStep, type Step } from './techniques/index.ts';
import type { Layout, Puzzle } from './types.ts';

function buildValidCandidates(
  layout: Layout,
  cookies: readonly number[],
): Candidates | null {
  const { size, regions } = layout;
  if (!Number.isInteger(size) || size <= 0) return null;

  const total = size * size;
  if (regions.length !== total) return null;

  for (const reg of regions) {
    if (!Number.isInteger(reg) || reg < 0 || reg >= size) {
      return null;
    }
  }

  for (const cell of cookies) {
    if (!Number.isInteger(cell) || cell < 0 || cell >= total) {
      return null;
    }
  }

  if (violations(layout, cookies).length > 0) {
    return null;
  }

  let c = initialCandidates(layout);
  for (const cell of cookies) {
    c = placeCookie(c, cell);
  }
  return c;
}

export function findHint(
  layout: Layout,
  cookies: readonly number[],
): Step | null {
  const c = buildValidCandidates(layout, cookies);
  if (c === null || isComplete(c)) return null;
  return findStep(c, 5);
}

export function mostConstrainedRegion(
  layout: Layout,
  cookies: readonly number[],
): number | null {
  const c = buildValidCandidates(layout, cookies);
  if (c === null || isComplete(c)) return null;

  const { size, regions, open, placed } = c;
  const total = size * size;
  const regionExists = new Uint8Array(size);
  const regionHasCookie = new Uint8Array(size);
  const regionOpenCount = new Int32Array(size);

  for (let cell = 0; cell < total; cell++) {
    const reg = regions[cell];
    regionExists[reg] = 1;
    if (open[cell]) {
      regionOpenCount[reg]++;
    }
  }

  for (const cell of placed) {
    regionHasCookie[regions[cell]] = 1;
  }

  let bestRegion: number | null = null;
  let bestCount = Infinity;

  for (let reg = 0; reg < size; reg++) {
    if (regionExists[reg] === 0 || regionHasCookie[reg] === 1) continue;
    if (regionOpenCount[reg] < bestCount) {
      bestCount = regionOpenCount[reg];
      bestRegion = reg;
    }
  }

  return bestRegion;
}

export function findWrongCrumbs(
  puzzle: Puzzle,
  crumbs: readonly number[],
): number[] {
  const { size, regions, solution } = puzzle;
  if (!Number.isInteger(size) || size <= 0) return [];

  const total = size * size;
  if (regions.length !== total || solution.length !== size) return [];

  const solutionCells = new Set<number>();
  for (let row = 0; row < size; row++) {
    const col = solution[row];
    if (!Number.isInteger(col) || col < 0 || col >= size) {
      return [];
    }
    solutionCells.add(row * size + col);
  }

  const seen = new Set<number>();
  const wrong: number[] = [];

  for (const cell of crumbs) {
    if (!Number.isInteger(cell) || cell < 0 || cell >= total) continue;
    if (seen.has(cell)) continue;
    seen.add(cell);
    if (solutionCells.has(cell)) {
      wrong.push(cell);
    }
  }

  return wrong;
}
