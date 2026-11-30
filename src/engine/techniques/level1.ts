import { type Candidates, placeCookie } from '../candidates.ts';
import type { Step, TechniqueName } from './index.ts';

function firstSingle(
  hasPlaced: Uint8Array,
  openCount: Int32Array,
  onlyCell: Int32Array,
  size: number,
): { index: number; cell: number } | null {
  for (let i = 0; i < size; i++) {
    if (hasPlaced[i] === 0 && openCount[i] === 1) {
      return { index: i, cell: onlyCell[i] };
    }
  }
  return null;
}

function buildPlacementStep(
  c: Candidates,
  cell: number,
  technique: TechniqueName,
  regions: readonly number[],
  lines: readonly string[],
): Step {
  const after = placeCookie(c, cell);
  const eliminate: number[] = [];
  for (let i = 0; i < c.open.length; i++) {
    if (i !== cell && c.open[i] && !after.open[i]) {
      eliminate.push(i);
    }
  }
  return {
    level: 1,
    technique,
    place: cell,
    eliminate,
    regions,
    lines,
  };
}

export function findLevel1(c: Candidates): Step | null {
  const { size, regions, open, placed } = c;
  if (!Number.isInteger(size) || size <= 0) return null;
  const total = size * size;
  if (open.length !== total || regions.length !== total) return null;

  const regionHasPlaced = new Uint8Array(size);
  const rowHasPlaced = new Uint8Array(size);
  const colHasPlaced = new Uint8Array(size);

  for (const cell of placed) {
    if (!Number.isInteger(cell) || cell < 0 || cell >= total) continue;
    rowHasPlaced[Math.floor(cell / size)] = 1;
    colHasPlaced[cell % size] = 1;
    const reg = regions[cell];
    if (reg >= 0 && reg < size) {
      regionHasPlaced[reg] = 1;
    }
  }

  const regionOpenCount = new Int32Array(size);
  const rowOpenCount = new Int32Array(size);
  const colOpenCount = new Int32Array(size);
  const regionOnlyCell = new Int32Array(size).fill(-1);
  const rowOnlyCell = new Int32Array(size).fill(-1);
  const colOnlyCell = new Int32Array(size).fill(-1);

  for (let cell = 0; cell < total; cell++) {
    if (!open[cell]) continue;
    const row = Math.floor(cell / size);
    const col = cell % size;
    const reg = regions[cell];

    rowOpenCount[row]++;
    rowOnlyCell[row] = cell;
    colOpenCount[col]++;
    colOnlyCell[col] = cell;
    if (reg >= 0 && reg < size) {
      regionOpenCount[reg]++;
      regionOnlyCell[reg] = cell;
    }
  }

  const regionSingle = firstSingle(
    regionHasPlaced,
    regionOpenCount,
    regionOnlyCell,
    size,
  );
  if (regionSingle !== null) {
    return buildPlacementStep(
      c,
      regionSingle.cell,
      'single-in-region',
      [regionSingle.index],
      [],
    );
  }

  const rowSingle = firstSingle(rowHasPlaced, rowOpenCount, rowOnlyCell, size);
  if (rowSingle !== null) {
    return buildPlacementStep(
      c,
      rowSingle.cell,
      'single-in-row',
      [],
      [`row:${rowSingle.index}`],
    );
  }

  const colSingle = firstSingle(colHasPlaced, colOpenCount, colOnlyCell, size);
  if (colSingle !== null) {
    return buildPlacementStep(
      c,
      colSingle.cell,
      'single-in-column',
      [],
      [`col:${colSingle.index}`],
    );
  }

  return null;
}
