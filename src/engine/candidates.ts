import { isSolved } from './rules.ts';
import type { Layout } from './types.ts';

export interface Candidates {
  readonly size: number;
  readonly regions: readonly number[];
  readonly open: readonly boolean[];
  readonly placed: readonly number[];
}

export function initialCandidates(layout: Layout): Candidates {
  const total =
    Number.isInteger(layout.size) && layout.size > 0
      ? layout.size * layout.size
      : 0;
  return {
    size: layout.size,
    regions: [...layout.regions],
    open: new Array<boolean>(total).fill(true),
    placed: [],
  };
}

export function placeCookie(c: Candidates, cell: number): Candidates {
  const { size, regions } = c;
  const open = c.open.slice();
  const total = size * size;

  if (
    !Number.isInteger(size) ||
    size <= 0 ||
    !Number.isInteger(cell) ||
    cell < 0 ||
    cell >= total ||
    open.length !== total
  ) {
    return {
      size,
      regions,
      open,
      placed: c.placed.slice(),
    };
  }

  const targetRow = Math.floor(cell / size);
  const targetCol = cell % size;
  const targetRegion = regions[cell];

  for (let col = 0; col < size; col++) {
    open[targetRow * size + col] = false;
  }

  for (let row = 0; row < size; row++) {
    open[row * size + targetCol] = false;
  }

  if (targetRegion !== undefined) {
    for (let i = 0; i < regions.length; i++) {
      if (regions[i] === targetRegion) {
        open[i] = false;
      }
    }
  }

  for (let dr = -1; dr <= 1; dr++) {
    const row = targetRow + dr;
    if (row < 0 || row >= size) continue;
    for (let dc = -1; dc <= 1; dc++) {
      const col = targetCol + dc;
      if (col < 0 || col >= size) continue;
      open[row * size + col] = false;
    }
  }

  const placed = c.placed.includes(cell)
    ? c.placed.slice()
    : [...c.placed, cell];

  return { size, regions, open, placed };
}

export function eliminate(c: Candidates, cells: readonly number[]): Candidates {
  const open = c.open.slice();
  for (const cell of cells) {
    if (Number.isInteger(cell) && cell >= 0 && cell < open.length) {
      open[cell] = false;
    }
  }
  return {
    size: c.size,
    regions: c.regions,
    open,
    placed: c.placed.slice(),
  };
}

export interface ContradictingUnits {
  readonly regions: readonly number[];
  readonly lines: readonly string[];
}

interface UnitOccupancy {
  readonly size: number;
  readonly rowCovered: Uint8Array;
  readonly colCovered: Uint8Array;
  readonly regionCovered: Uint8Array;
}

function computeUnitOccupancy(c: Candidates): UnitOccupancy | null {
  const { size, regions, open, placed } = c;
  if (!Number.isInteger(size) || size <= 0) return null;
  const total = size * size;
  if (open.length !== total || regions.length !== total) return null;

  const rowCovered = new Uint8Array(size);
  const colCovered = new Uint8Array(size);
  const regionCovered = new Uint8Array(size);

  for (const cell of placed) {
    if (!Number.isInteger(cell) || cell < 0 || cell >= total) continue;
    rowCovered[Math.floor(cell / size)] = 1;
    colCovered[cell % size] = 1;
    const reg = regions[cell];
    if (reg >= 0 && reg < size) {
      regionCovered[reg] = 1;
    }
  }

  for (let i = 0; i < total; i++) {
    if (!open[i]) continue;
    rowCovered[Math.floor(i / size)] = 1;
    colCovered[i % size] = 1;
    const reg = regions[i];
    if (reg >= 0 && reg < size) {
      regionCovered[reg] = 1;
    }
  }

  return { size, rowCovered, colCovered, regionCovered };
}

export function hasContradiction(c: Candidates): boolean {
  const occupancy = computeUnitOccupancy(c);
  if (occupancy === null) return false;
  const { size, rowCovered, colCovered, regionCovered } = occupancy;

  for (let i = 0; i < size; i++) {
    if (rowCovered[i] === 0 || colCovered[i] === 0 || regionCovered[i] === 0) {
      return true;
    }
  }

  return false;
}

export function collectContradictingUnits(c: Candidates): ContradictingUnits {
  const outRegions: number[] = [];
  const outLines: string[] = [];
  const occupancy = computeUnitOccupancy(c);
  if (occupancy === null) {
    return { regions: outRegions, lines: outLines };
  }
  const { size, rowCovered, colCovered, regionCovered } = occupancy;

  for (let i = 0; i < size; i++) {
    if (regionCovered[i] === 0) {
      outRegions.push(i);
    }
    if (rowCovered[i] === 0) {
      outLines.push(`row:${i}`);
    }
    if (colCovered[i] === 0) {
      outLines.push(`col:${i}`);
    }
  }

  return { regions: outRegions, lines: outLines };
}

export function isComplete(c: Candidates): boolean {
  return isSolved({ size: c.size, regions: c.regions }, c.placed);
}
