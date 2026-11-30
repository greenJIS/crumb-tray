import type { Rng } from './prng.ts';

/**
 * Generates a valid non-touching cookie column placement (one per row and column) via randomized backtracking.
 */
export function randomSolution(size: number, rng: Rng): number[] | null {
  if (!Number.isInteger(size) || size <= 0) {
    return null;
  }

  const usedCols = new Uint8Array(size);
  const cols = new Array<number>(size);

  function backtrack(row: number, prevCol: number): boolean {
    if (row === size) {
      return true;
    }

    const avail: number[] = [];
    for (let col = 0; col < size; col++) {
      if (usedCols[col] === 0 && (row === 0 || Math.abs(col - prevCol) > 1)) {
        avail.push(col);
      }
    }
    if (avail.length === 0) {
      return false;
    }

    const candidates = rng.shuffle(avail);
    for (const col of candidates) {
      usedCols[col] = 1;
      cols[row] = col;
      if (backtrack(row + 1, col)) {
        return true;
      }
      usedCols[col] = 0;
    }
    return false;
  }

  return backtrack(0, -2) ? cols : null;
}
