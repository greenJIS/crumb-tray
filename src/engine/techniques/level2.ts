import {
  type Candidates,
  hasContradiction,
  placeCookie,
} from '../candidates.ts';
import type { Step } from './index.ts';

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

function findRegionInLine(
  size: number,
  regions: readonly number[],
  regionHasPlaced: Uint8Array,
  rowHasPlaced: Uint8Array,
  colHasPlaced: Uint8Array,
  regionOpenCells: readonly number[][],
  rowOpenCells: readonly number[][],
  colOpenCells: readonly number[][],
): Step | null {
  for (let reg = 0; reg < size; reg++) {
    if (regionHasPlaced[reg] !== 0) continue;
    const cells = regionOpenCells[reg];
    if (cells.length === 0) continue;

    const targetRow = Math.floor(cells[0] / size);
    if (
      rowHasPlaced[targetRow] === 0 &&
      cells.every((cell) => Math.floor(cell / size) === targetRow)
    ) {
      const eliminate = rowOpenCells[targetRow].filter(
        (cell) => regions[cell] !== reg,
      );
      if (eliminate.length > 0) {
        return {
          level: 2,
          technique: 'region-in-line',
          place: null,
          eliminate,
          regions: [reg],
          lines: [`row:${targetRow}`],
        };
      }
    }

    const targetCol = cells[0] % size;
    if (
      colHasPlaced[targetCol] === 0 &&
      cells.every((cell) => cell % size === targetCol)
    ) {
      const eliminate = colOpenCells[targetCol].filter(
        (cell) => regions[cell] !== reg,
      );
      if (eliminate.length > 0) {
        return {
          level: 2,
          technique: 'region-in-line',
          place: null,
          eliminate,
          regions: [reg],
          lines: [`col:${targetCol}`],
        };
      }
    }
  }

  return null;
}

function findLineInRegion(
  size: number,
  regions: readonly number[],
  lineKind: 'row' | 'col',
  lineHasPlaced: Uint8Array,
  regionHasPlaced: Uint8Array,
  lineOpenCells: readonly number[][],
  regionOpenCells: readonly number[][],
): Step | null {
  for (let lineIndex = 0; lineIndex < size; lineIndex++) {
    if (lineHasPlaced[lineIndex] !== 0) continue;
    const cells = lineOpenCells[lineIndex];
    if (cells.length === 0) continue;

    const reg = regions[cells[0]];
    if (reg < 0 || reg >= size || regionHasPlaced[reg] !== 0) continue;
    if (!cells.every((cell) => regions[cell] === reg)) continue;

    const eliminate = regionOpenCells[reg].filter((cell) => {
      const cellLine =
        lineKind === 'row' ? Math.floor(cell / size) : cell % size;
      return cellLine !== lineIndex;
    });
    if (eliminate.length > 0) {
      return {
        level: 2,
        technique: 'line-in-region',
        place: null,
        eliminate,
        regions: [reg],
        lines: [`${lineKind}:${lineIndex}`],
      };
    }
  }

  return null;
}

function findAdjacentBlock(c: Candidates): Step | null {
  if (hasContradiction(c)) return null;
  const total = c.size * c.size;
  for (let cell = 0; cell < total; cell++) {
    if (!c.open[cell]) continue;
    const after = placeCookie(c, cell);
    if (!hasContradiction(after)) continue;

    const { regions, lines } = collectContradictingUnits(after);
    return {
      level: 2,
      technique: 'adjacent-block',
      place: null,
      eliminate: [cell],
      regions,
      lines,
    };
  }

  return null;
}

export function findLevel2(c: Candidates): Step | null {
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

  const regionOpenCells: number[][] = Array.from({ length: size }, () => []);
  const rowOpenCells: number[][] = Array.from({ length: size }, () => []);
  const colOpenCells: number[][] = Array.from({ length: size }, () => []);

  for (let cell = 0; cell < total; cell++) {
    if (!open[cell]) continue;
    const row = Math.floor(cell / size);
    const col = cell % size;
    const reg = regions[cell];

    rowOpenCells[row].push(cell);
    colOpenCells[col].push(cell);
    if (reg >= 0 && reg < size) {
      regionOpenCells[reg].push(cell);
    }
  }

  return (
    findRegionInLine(
      size,
      regions,
      regionHasPlaced,
      rowHasPlaced,
      colHasPlaced,
      regionOpenCells,
      rowOpenCells,
      colOpenCells,
    ) ??
    findLineInRegion(
      size,
      regions,
      'row',
      rowHasPlaced,
      regionHasPlaced,
      rowOpenCells,
      regionOpenCells,
    ) ??
    findLineInRegion(
      size,
      regions,
      'col',
      colHasPlaced,
      regionHasPlaced,
      colOpenCells,
      regionOpenCells,
    ) ??
    findAdjacentBlock(c)
  );
}
