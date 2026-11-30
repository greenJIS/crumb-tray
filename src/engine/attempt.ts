import { type Grade, gradePuzzle, matchesTier } from './grade.ts';
import { randomSolution } from './layout.ts';
import { createRng, type Rng, sizeForSeed } from './prng.ts';
import { growRegions } from './regions.ts';
import { countSolutions } from './solver.ts';
import type { Puzzle, TierId } from './types.ts';

const MAX_REPAIR_STEPS = 20;
const MRV_NODE_CAP = 20_000;

interface RepairMove {
  readonly cell: number;
  readonly row: number;
  readonly col: number;
  readonly fromReg: number;
  readonly toReg: number;
  readonly score: number;
}

function findTwoSolutionsMRV(
  regions: readonly number[],
  size: number,
  planted: readonly number[],
): number[][] | null {
  const total = size * size;
  const regionCells: number[][] = Array.from({ length: size }, () => []);
  for (let cell = 0; cell < total; cell++) {
    regionCells[regions[cell]].push(cell);
  }

  const colUsed = new Uint8Array(size);
  const rowCol = new Int32Array(size).fill(-1);
  const regUsed = new Uint8Array(size);
  const sols: number[][] = [];
  let nodes = 0;

  function isCellOpen(cell: number): boolean {
    const r = Math.floor(cell / size);
    const c = cell % size;
    if (rowCol[r] !== -1 || colUsed[c] !== 0) return false;
    if (r > 0 && rowCol[r - 1] !== -1 && Math.abs(rowCol[r - 1] - c) <= 1) {
      return false;
    }
    if (
      r + 1 < size &&
      rowCol[r + 1] !== -1 &&
      Math.abs(rowCol[r + 1] - c) <= 1
    ) {
      return false;
    }
    return true;
  }

  function backtrack(placed: number): boolean {
    if (++nodes > MRV_NODE_CAP) return true;
    if (placed === size) {
      sols.push(Array.from(rowCol));
      return sols.length >= 2;
    }

    let bestCells: number[] | null = null;
    let bestLen = Infinity;

    for (let reg = 0; reg < size; reg++) {
      if (regUsed[reg] !== 0) continue;
      const open: number[] = [];
      for (const cell of regionCells[reg]) {
        if (isCellOpen(cell)) open.push(cell);
      }
      if (open.length === 0) return false;
      if (open.length < bestLen) {
        bestLen = open.length;
        bestCells = open;
        if (bestLen === 1) break;
      }
    }

    if (bestLen > 1) {
      for (let r = 0; r < size; r++) {
        if (rowCol[r] !== -1) continue;
        const open: number[] = [];
        const off = r * size;
        for (let c = 0; c < size; c++) {
          const cell = off + c;
          if (regUsed[regions[cell]] === 0 && isCellOpen(cell)) {
            open.push(cell);
          }
        }
        if (open.length === 0) return false;
        if (open.length < bestLen) {
          bestLen = open.length;
          bestCells = open;
          if (bestLen === 1) break;
        }
      }
    }

    if (bestLen > 1) {
      for (let c = 0; c < size; c++) {
        if (colUsed[c] !== 0) continue;
        const open: number[] = [];
        for (let r = 0; r < size; r++) {
          const cell = r * size + c;
          if (regUsed[regions[cell]] === 0 && isCellOpen(cell)) {
            open.push(cell);
          }
        }
        if (open.length === 0) return false;
        if (open.length < bestLen) {
          bestLen = open.length;
          bestCells = open;
          if (bestLen === 1) break;
        }
      }
    }

    if (bestCells === null) return false;

    // Try non-planted cells first so alternate solutions surface immediately.
    bestCells.sort((a, b) => {
      const aPlanted = planted[Math.floor(a / size)] === a % size ? 1 : 0;
      const bPlanted = planted[Math.floor(b / size)] === b % size ? 1 : 0;
      return aPlanted - bPlanted;
    });

    for (const cell of bestCells) {
      const r = Math.floor(cell / size);
      const c = cell % size;
      const reg = regions[cell];
      rowCol[r] = c;
      colUsed[c] = 1;
      regUsed[reg] = 1;
      const stop = backtrack(placed + 1);
      rowCol[r] = -1;
      colUsed[c] = 0;
      regUsed[reg] = 0;
      if (stop) return true;
    }

    return false;
  }

  backtrack(0);
  return nodes > MRV_NODE_CAP ? null : sols;
}

function isRegionConnectedAfterRemove(
  regions: readonly number[],
  size: number,
  regionId: number,
  removedCell: number,
  expectedCount: number,
): boolean {
  if (expectedCount <= 1) return false;
  const total = size * size;
  let start = -1;
  for (let i = 0; i < total; i++) {
    if (i !== removedCell && regions[i] === regionId) {
      start = i;
      break;
    }
  }
  if (start === -1) return false;

  const visited = new Uint8Array(total);
  const queue: number[] = [start];
  visited[start] = 1;
  let head = 0;

  while (head < queue.length) {
    const cell = queue[head++];
    const row = Math.floor(cell / size);
    const col = cell % size;

    if (row > 0) {
      const n = cell - size;
      if (n !== removedCell && visited[n] === 0 && regions[n] === regionId) {
        visited[n] = 1;
        queue.push(n);
      }
    }
    if (row + 1 < size) {
      const n = cell + size;
      if (n !== removedCell && visited[n] === 0 && regions[n] === regionId) {
        visited[n] = 1;
        queue.push(n);
      }
    }
    if (col > 0) {
      const n = cell - 1;
      if (n !== removedCell && visited[n] === 0 && regions[n] === regionId) {
        visited[n] = 1;
        queue.push(n);
      }
    }
    if (col + 1 < size) {
      const n = cell + 1;
      if (n !== removedCell && visited[n] === 0 && regions[n] === regionId) {
        visited[n] = 1;
        queue.push(n);
      }
    }
  }

  return queue.length === expectedCount - 1;
}

function orthogonalNeighbors(cell: number, size: number): number[] {
  const row = Math.floor(cell / size);
  const col = cell % size;
  const neighbors: number[] = [];
  if (row > 0) neighbors.push(cell - size);
  if (row + 1 < size) neighbors.push(cell + size);
  if (col > 0) neighbors.push(cell - 1);
  if (col + 1 < size) neighbors.push(cell + 1);
  return neighbors;
}

function collectBoundaryMoves(
  reg: readonly number[],
  size: number,
  targetCells: readonly number[],
  counts: Int32Array,
  minR: Int32Array,
  maxR: Int32Array,
  minC: Int32Array,
  maxC: Int32Array,
  minKeep: number,
): RepairMove[] {
  const moves: RepairMove[] = [];
  for (const cell of targetCells) {
    const fromReg = reg[cell];
    const row = Math.floor(cell / size);
    const col = cell % size;

    const adjRegs = new Set<number>();
    for (const n of orthogonalNeighbors(cell, size)) {
      if (reg[n] !== fromReg) adjRegs.add(reg[n]);
    }
    if (
      adjRegs.size === 0 ||
      !isRegionConnectedAfterRemove(reg, size, fromReg, cell, counts[fromReg])
    ) {
      continue;
    }

    const tinyPenalty = counts[fromReg] <= minKeep ? -400 : 0;
    for (const toReg of adjRegs) {
      const expRowPenalty = row < minR[toReg] || row > maxR[toReg] ? -2000 : 0;
      const expColPenalty = col < minC[toReg] || col > maxC[toReg] ? -2000 : 0;
      moves.push({
        cell,
        row,
        col,
        fromReg,
        toReg,
        score: expRowPenalty + expColPenalty + tinyPenalty + counts[toReg],
      });
    }
  }
  return moves;
}

function repairRegions(
  initialRegions: readonly number[],
  size: number,
  planted: readonly number[],
  rng: Rng,
  minKeep: number,
): number[] | null {
  const reg = initialRegions.slice();
  const counts = new Int32Array(size);
  const minR = new Int32Array(size).fill(size);
  const maxR = new Int32Array(size).fill(-1);
  const minC = new Int32Array(size).fill(size);
  const maxC = new Int32Array(size).fill(-1);

  for (let cell = 0; cell < size * size; cell++) {
    const r = reg[cell];
    const row = Math.floor(cell / size);
    const col = cell % size;
    counts[r]++;
    if (row < minR[r]) minR[r] = row;
    if (row > maxR[r]) maxR[r] = row;
    if (col < minC[r]) minC[r] = col;
    if (col > maxC[r]) maxC[r] = col;
  }

  const plantedSet = new Set<number>();
  for (let r = 0; r < size; r++) {
    plantedSet.add(r * size + planted[r]);
  }

  for (let step = 0; step < MAX_REPAIR_STEPS; step++) {
    const sols = findTwoSolutionsMRV(reg, size, planted);
    if (sols === null || sols.length === 0) return null;
    if (sols.length === 1) return reg;

    const alt = sols.find((s) => s.some((col, row) => col !== planted[row]));
    if (alt === undefined) return null;

    const diffCells: number[] = [];
    for (let r = 0; r < size; r++) {
      if (alt[r] !== planted[r]) {
        diffCells.push(r * size + alt[r]);
      }
    }

    let moves = collectBoundaryMoves(
      reg,
      size,
      diffCells,
      counts,
      minR,
      maxR,
      minC,
      maxC,
      minKeep,
    );

    // Fallback: if no differing alternate cell sits on a boundary, expose an adjacent non-planted cell.
    if (moves.length === 0) {
      const adjacentSet = new Set<number>();
      for (const cell of diffCells) {
        for (const adj of orthogonalNeighbors(cell, size)) {
          if (!plantedSet.has(adj)) adjacentSet.add(adj);
        }
      }
      moves = collectBoundaryMoves(
        reg,
        size,
        Array.from(adjacentSet),
        counts,
        minR,
        maxR,
        minC,
        maxC,
        minKeep,
      );
    }

    if (moves.length === 0) break;

    moves.sort((a, b) => b.score - a.score);
    const chosen = moves[rng.int(Math.min(moves.length, 2))];
    reg[chosen.cell] = chosen.toReg;
    counts[chosen.fromReg]--;
    counts[chosen.toReg]++;
    if (chosen.row < minR[chosen.toReg]) minR[chosen.toReg] = chosen.row;
    if (chosen.row > maxR[chosen.toReg]) maxR[chosen.toReg] = chosen.row;
    if (chosen.col < minC[chosen.toReg]) minC[chosen.toReg] = chosen.col;
    if (chosen.col > maxC[chosen.toReg]) maxC[chosen.toReg] = chosen.col;
  }

  const finalSols = findTwoSolutionsMRV(reg, size, planted);
  return finalSols !== null && finalSols.length === 1 ? reg : null;
}

/**
 * Runs a single deterministic puzzle generation attempt for `(tier, seed)`, returning `null` unless unique and tier-matched.
 */
export function attemptPuzzle(
  tier: TierId,
  seed: number,
): { puzzle: Puzzle; grade: Grade } | null {
  const rng = createRng(seed);
  const size = sizeForSeed(tier, seed);
  const solution = randomSolution(size, rng);
  if (solution === null) return null;

  let regions = growRegions(solution, rng);
  const initialCount = countSolutions({ size, regions }, 2);
  if (initialCount === 0) return null;

  if (initialCount > 1) {
    const minKeep = tier === 'easy' ? 1 : tier === 'medium' ? 2 : 3;
    const repaired = repairRegions(regions, size, solution, rng, minKeep);
    if (repaired === null) return null;
    if (countSolutions({ size, regions: repaired }, 2) !== 1) return null;
    regions = repaired;
  }

  const puzzle: Puzzle = { size, regions, solution };
  const grade = gradePuzzle(puzzle);
  if (!matchesTier(grade, tier)) return null;

  return { puzzle, grade };
}
