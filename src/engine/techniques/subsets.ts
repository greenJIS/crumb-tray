import type { Candidates } from '../candidates.ts';
import type { TechniqueLevel } from '../types.ts';
import type { Step, TechniqueName } from './index.ts';

// Bitmasks use bits 0..(size - 1); capping at 30 avoids signed 32-bit shift overflow.
const MAX_BOARD_SIZE = 30;

type LineKind = 'row' | 'col';

interface SourceUnit {
  readonly id: number;
  readonly targetMask: number;
}

const SUBSET_META: Record<
  2 | 3 | 4,
  { readonly level: TechniqueLevel; readonly technique: TechniqueName }
> = {
  2: { level: 3, technique: 'subset-2' },
  3: { level: 4, technique: 'subset-3' },
  4: { level: 5, technique: 'subset-4' },
};

function popcount(mask: number): number {
  let v = mask;
  v = v - ((v >>> 1) & 0x55555555);
  v = (v & 0x33333333) + ((v >>> 2) & 0x33333333);
  return (((v + (v >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24;
}

function lineCoord(cell: number, size: number, lineKind: LineKind): number {
  return lineKind === 'row' ? Math.floor(cell / size) : cell % size;
}

function maskToSortedIds(mask: number, size: number): number[] {
  const ids: number[] = [];
  for (let i = 0; i < size; i++) {
    if ((mask & (1 << i)) !== 0) {
      ids.push(i);
    }
  }
  return ids;
}

function searchSubset(
  n: 2 | 3 | 4,
  sources: readonly SourceUnit[],
  targetHasPlaced: Uint8Array,
  targetOpenCells: readonly number[][],
  cellSourceId: (cell: number) => number,
  buildStep: (
    chosenSourceIds: number[],
    unionTargetIds: number[],
    eliminate: number[],
  ) => Step,
): Step | null {
  if (sources.length < n) return null;
  const size = targetHasPlaced.length;

  function dfs(
    startIdx: number,
    depth: number,
    chosenSourceMask: number,
    unionTargetMask: number,
  ): Step | null {
    if (depth === n) {
      if (popcount(unionTargetMask) !== n) return null;
      const eliminate: number[] = [];
      for (let t = 0; t < size; t++) {
        if ((unionTargetMask & (1 << t)) === 0 || targetHasPlaced[t] !== 0) {
          continue;
        }
        for (const cell of targetOpenCells[t]) {
          if ((chosenSourceMask & (1 << cellSourceId(cell))) === 0) {
            eliminate.push(cell);
          }
        }
      }
      if (eliminate.length === 0) return null;
      eliminate.sort((a, b) => a - b);
      return buildStep(
        maskToSortedIds(chosenSourceMask, size),
        maskToSortedIds(unionTargetMask, size),
        eliminate,
      );
    }

    const maxStart = sources.length - (n - depth);
    for (let i = startIdx; i <= maxStart; i++) {
      const nextUnion = unionTargetMask | sources[i].targetMask;
      if (popcount(nextUnion) > n) continue;
      const step = dfs(
        i + 1,
        depth + 1,
        chosenSourceMask | (1 << sources[i].id),
        nextUnion,
      );
      if (step !== null) return step;
    }
    return null;
  }

  return dfs(0, 0, 0, 0);
}

function findDirectedSubset(
  size: number,
  n: 2 | 3 | 4,
  sourceHasPlaced: Uint8Array,
  targetHasPlaced: Uint8Array,
  sourceOpenCells: readonly number[][],
  targetOpenCells: readonly number[][],
  cellSourceId: (cell: number) => number,
  cellTargetId: (cell: number) => number,
  buildStep: (
    chosenSourceIds: number[],
    unionTargetIds: number[],
    eliminate: number[],
  ) => Step,
): Step | null {
  const sources: SourceUnit[] = [];

  for (let id = 0; id < size; id++) {
    if (sourceHasPlaced[id] !== 0) continue;
    const cells = sourceOpenCells[id];
    if (cells.length === 0) continue;

    let targetMask = 0;
    for (const cell of cells) {
      targetMask |= 1 << cellTargetId(cell);
    }
    if (popcount(targetMask) <= n) {
      sources.push({ id, targetMask });
    }
  }

  return searchSubset(
    n,
    sources,
    targetHasPlaced,
    targetOpenCells,
    cellSourceId,
    buildStep,
  );
}

export function findSubset(c: Candidates, n: 2 | 3 | 4): Step | null {
  const { size, regions, open, placed } = c;
  if (!Number.isInteger(size) || size <= 0 || size > MAX_BOARD_SIZE) {
    return null;
  }
  const total = size * size;
  if (open.length !== total || regions.length !== total) return null;

  for (let i = 0; i < total; i++) {
    const reg = regions[i];
    if (!Number.isInteger(reg) || reg < 0 || reg >= size) return null;
  }

  const regionHasPlaced = new Uint8Array(size);
  const rowHasPlaced = new Uint8Array(size);
  const colHasPlaced = new Uint8Array(size);

  for (const cell of placed) {
    if (!Number.isInteger(cell) || cell < 0 || cell >= total) continue;
    rowHasPlaced[Math.floor(cell / size)] = 1;
    colHasPlaced[cell % size] = 1;
    regionHasPlaced[regions[cell]] = 1;
  }

  const regionOpenCells: number[][] = Array.from({ length: size }, () => []);
  const rowOpenCells: number[][] = Array.from({ length: size }, () => []);
  const colOpenCells: number[][] = Array.from({ length: size }, () => []);

  for (let cell = 0; cell < total; cell++) {
    if (!open[cell]) continue;
    rowOpenCells[Math.floor(cell / size)].push(cell);
    colOpenCells[cell % size].push(cell);
    regionOpenCells[regions[cell]].push(cell);
  }

  const { level, technique } = SUBSET_META[n];
  const lineViews: readonly {
    kind: LineKind;
    hasPlaced: Uint8Array;
    openCells: readonly number[][];
  }[] = [
    { kind: 'row', hasPlaced: rowHasPlaced, openCells: rowOpenCells },
    { kind: 'col', hasPlaced: colHasPlaced, openCells: colOpenCells },
  ];

  for (const { kind, hasPlaced, openCells } of lineViews) {
    const step = findDirectedSubset(
      size,
      n,
      regionHasPlaced,
      hasPlaced,
      regionOpenCells,
      openCells,
      (cell) => regions[cell],
      (cell) => lineCoord(cell, size, kind),
      (chosenRegions, unionLines, eliminate) => ({
        level,
        technique,
        place: null,
        eliminate,
        regions: chosenRegions,
        lines: unionLines.map((line) => `${kind}:${line}`),
      }),
    );
    if (step !== null) return step;
  }

  for (const { kind, hasPlaced, openCells } of lineViews) {
    const step = findDirectedSubset(
      size,
      n,
      hasPlaced,
      regionHasPlaced,
      openCells,
      regionOpenCells,
      (cell) => lineCoord(cell, size, kind),
      (cell) => regions[cell],
      (chosenLines, unionRegions, eliminate) => ({
        level,
        technique,
        place: null,
        eliminate,
        regions: unionRegions,
        lines: chosenLines.map((line) => `${kind}:${line}`),
      }),
    );
    if (step !== null) return step;
  }

  return null;
}

export function findLevel3(c: Candidates): Step | null {
  return findSubset(c, 2);
}

export function findLevel4(c: Candidates): Step | null {
  return findSubset(c, 3);
}
