import type { Layout } from './types.ts';

// Bitmasks use bits 0..(size - 1); capping at 30 avoids signed 32-bit shift overflow.
const MAX_BOARD_SIZE = 30;

interface PreparedLayout {
  size: number;
  regions: readonly number[];
  fullMask: number;
  suffixRegionMask: Int32Array;
}

function prepareLayout(layout: Layout): PreparedLayout | null {
  if (!layout || typeof layout !== 'object') return null;

  const { size, regions } = layout;
  if (!Number.isInteger(size) || size <= 0 || size > MAX_BOARD_SIZE) {
    return null;
  }
  if (!regions || regions.length !== size * size) {
    return null;
  }

  const fullMask = (1 << size) - 1;
  const suffixRegionMask = new Int32Array(size);
  let seenRegions = 0;

  for (let row = size - 1; row >= 0; row--) {
    const rowOffset = row * size;
    for (let col = 0; col < size; col++) {
      const region = regions[rowOffset + col];
      if (!Number.isInteger(region) || region < 0 || region >= size) {
        return null;
      }
      seenRegions |= 1 << region;
    }
    suffixRegionMask[row] = seenRegions;
  }

  if (suffixRegionMask[0] !== fullMask) {
    return null;
  }

  return { size, regions, fullMask, suffixRegionMask };
}

function searchSolutions(
  layout: Layout,
  limit: number,
  captureFirst: boolean,
): { count: number; first: number[] | null } {
  if (typeof limit !== 'number' || Number.isNaN(limit) || limit <= 0) {
    return { count: 0, first: null };
  }

  const maxCount = limit === Infinity ? Infinity : Math.floor(limit);
  if (!(maxCount > 0)) {
    return { count: 0, first: null };
  }

  const prepared = prepareLayout(layout);
  if (prepared === null) {
    return { count: 0, first: null };
  }

  const { size, regions, fullMask, suffixRegionMask } = prepared;
  const current = new Array<number>(size);
  let count = 0;
  let first: number[] | null = null;

  function dfs(
    row: number,
    prevCol: number,
    colMask: number,
    regionMask: number,
  ): void {
    if (row === size) {
      count++;
      if (captureFirst && first === null) {
        first = current.slice();
      }
      return;
    }

    if ((regionMask | suffixRegionMask[row]) !== fullMask) {
      return;
    }

    const adjMask =
      row === 0
        ? 0
        : (1 << prevCol) |
          (prevCol > 0 ? 1 << (prevCol - 1) : 0) |
          (prevCol + 1 < size ? 1 << (prevCol + 1) : 0);

    let avail = fullMask & ~(colMask | adjMask);
    const rowOffset = row * size;

    while (avail !== 0) {
      const bit = avail & -avail;
      avail ^= bit;
      const col = 31 - Math.clz32(bit);
      const regionBit = 1 << regions[rowOffset + col];
      if ((regionMask & regionBit) !== 0) continue;

      current[row] = col;
      dfs(row + 1, col, colMask | bit, regionMask | regionBit);
      if (count >= maxCount) return;
    }
  }

  dfs(0, -1, 0, 0);
  return { count, first };
}

/**
 * Counts valid cookie placements for `layout`, stopping once `limit` solutions are found.
 */
export function countSolutions(layout: Layout, limit: number): number {
  return searchSolutions(layout, limit, false).count;
}

/**
 * Returns the column index per row for the first valid solution, or `null` if none exists.
 */
export function solve(layout: Layout): number[] | null {
  return searchSolutions(layout, 1, true).first;
}
