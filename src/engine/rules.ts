import type { Layout, Puzzle } from './types.ts';

export interface Violation {
  kind: 'row' | 'column' | 'region' | 'touching';
  cells: readonly [number, number];
}

function isValidCell(cell: number, size: number): boolean {
  return (
    Number.isInteger(size) &&
    size > 0 &&
    Number.isInteger(cell) &&
    cell >= 0 &&
    cell < size * size
  );
}

export function isCorrectCookie(puzzle: Puzzle, cell: number): boolean {
  if (!isValidCell(cell, puzzle.size)) return false;
  const row = Math.floor(cell / puzzle.size);
  const col = cell % puzzle.size;
  return row < puzzle.solution.length && puzzle.solution[row] === col;
}

export function isAdjacent(a: number, b: number, size: number): boolean {
  if (!isValidCell(a, size) || !isValidCell(b, size) || a === b) return false;
  const rowA = Math.floor(a / size);
  const colA = a % size;
  const rowB = Math.floor(b / size);
  const colB = b % size;
  return Math.abs(rowA - rowB) <= 1 && Math.abs(colA - colB) <= 1;
}

export function violations(
  layout: Layout,
  cookies: readonly number[],
): Violation[] {
  const { size, regions } = layout;
  if (!Number.isInteger(size) || size <= 0) return [];

  const result: Violation[] = [];
  for (let i = 0; i < cookies.length; i++) {
    const a = cookies[i];
    if (!isValidCell(a, size)) continue;
    const rowA = Math.floor(a / size);
    const colA = a % size;

    for (let j = i + 1; j < cookies.length; j++) {
      const b = cookies[j];
      if (!isValidCell(b, size)) continue;
      const rowB = Math.floor(b / size);
      const colB = b % size;

      if (rowA === rowB) {
        result.push({ kind: 'row', cells: [a, b] });
      } else if (colA === colB) {
        result.push({ kind: 'column', cells: [a, b] });
      } else if (
        a < regions.length &&
        b < regions.length &&
        regions[a] === regions[b]
      ) {
        result.push({ kind: 'region', cells: [a, b] });
      } else if (Math.abs(rowA - rowB) <= 1 && Math.abs(colA - colB) <= 1) {
        result.push({ kind: 'touching', cells: [a, b] });
      }
    }
  }
  return result;
}

export function isSolved(layout: Layout, cookies: readonly number[]): boolean {
  const { size, regions } = layout;
  if (!Number.isInteger(size) || size <= 0) return false;
  if (regions.length !== size * size) return false;
  if (cookies.length !== size) return false;
  if (!cookies.every((cell) => isValidCell(cell, size))) return false;
  return violations(layout, cookies).length === 0;
}

function isRegionConnected(
  regions: readonly number[],
  size: number,
  regionId: number,
  startCell: number,
  expectedCount: number,
): boolean {
  const visited = new Uint8Array(size * size);
  const queue: number[] = [startCell];
  visited[startCell] = 1;
  let head = 0;

  while (head < queue.length) {
    const cell = queue[head++];
    const row = Math.floor(cell / size);
    const col = cell % size;

    const neighbors: number[] = [];
    if (row > 0) neighbors.push(cell - size);
    if (row + 1 < size) neighbors.push(cell + size);
    if (col > 0) neighbors.push(cell - 1);
    if (col + 1 < size) neighbors.push(cell + 1);

    for (const next of neighbors) {
      if (visited[next] === 0 && regions[next] === regionId) {
        visited[next] = 1;
        queue.push(next);
      }
    }
  }

  return queue.length === expectedCount;
}

export function validatePuzzleShape(puzzle: Puzzle): string | null {
  const { size, regions, solution } = puzzle;
  if (!Number.isInteger(size) || size <= 0) {
    return `Invalid tray size: ${size}`;
  }

  const totalCells = size * size;
  if (regions.length !== totalCells) {
    return `Expected ${totalCells} region entries, got ${regions.length}`;
  }

  const regionCounts = new Int32Array(size);
  const regionStarts = new Int32Array(size).fill(-1);

  for (let i = 0; i < totalCells; i++) {
    const region = regions[i];
    if (!Number.isInteger(region) || region < 0 || region >= size) {
      return `Invalid region id ${region} at cell ${i}`;
    }
    if (regionStarts[region] === -1) {
      regionStarts[region] = i;
    }
    regionCounts[region]++;
  }

  for (let r = 0; r < size; r++) {
    if (regionCounts[r] === 0) {
      return `Missing region ${r}`;
    }
    if (
      !isRegionConnected(regions, size, r, regionStarts[r], regionCounts[r])
    ) {
      return `Region ${r} is disconnected`;
    }
  }

  if (solution.length !== size) {
    return `Expected solution of length ${size}, got ${solution.length}`;
  }

  const solutionCells: number[] = [];
  for (let row = 0; row < size; row++) {
    const col = solution[row];
    if (!Number.isInteger(col) || col < 0 || col >= size) {
      return `Invalid solution column ${col} at row ${row}`;
    }
    solutionCells.push(row * size + col);
  }

  const found = violations(puzzle, solutionCells);
  if (found.length > 0) {
    const first = found[0];
    return `Solution has ${first.kind} violation at cells ${first.cells[0]} and ${first.cells[1]}`;
  }

  return null;
}
