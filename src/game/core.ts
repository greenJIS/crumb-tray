import type { GeneratedPuzzle } from '../engine/index.ts';
import {
  BASE_HINTS,
  type CellState,
  type GameState,
  START_LIVES,
} from './types.ts';

function emptyCells(size: number): CellState[] {
  return Array.from({ length: size * size }, () => 'empty');
}

function cellsWithState(state: GameState, target: CellState): number[] {
  const result: number[] = [];
  for (let i = 0; i < state.cells.length; i++) {
    if (state.cells[i] === target) {
      result.push(i);
    }
  }
  return result;
}

/**
 * Creates a fresh game state for a generated puzzle.
 */
export function newGame(generated: GeneratedPuzzle, hints?: number): GameState {
  const initialHints = hints ?? BASE_HINTS;
  return {
    puzzle: generated.puzzle,
    tier: generated.tier,
    level: generated.level,
    cells: emptyCells(generated.puzzle.size),
    lives: START_LIVES,
    hintsLeft: initialHints,
    initialHints,
    elapsedMs: 0,
    status: 'playing',
    history: [],
    retried: false,
  };
}

/**
 * Restarts the same puzzle from scratch while marking the run as retried.
 */
export function resetGame(state: GameState): GameState {
  return {
    puzzle: state.puzzle,
    tier: state.tier,
    level: state.level,
    cells: emptyCells(state.puzzle.size),
    lives: START_LIVES,
    hintsLeft: state.initialHints,
    initialHints: state.initialHints,
    elapsedMs: 0,
    status: 'playing',
    history: [],
    retried: true,
  };
}

/**
 * Lists cell indices currently holding a cookie, in ascending order.
 */
export function cookiesOf(state: GameState): number[] {
  return cellsWithState(state, 'cookie');
}

/**
 * Lists cell indices currently marked as a crumb, in ascending order.
 */
export function crumbsOf(state: GameState): number[] {
  return cellsWithState(state, 'crumb');
}

/**
 * Returns which edges of `cell` border an in-bounds neighbor in a different region.
 */
export function regionEdges(
  regions: readonly number[],
  size: number,
  cell: number,
): { top: boolean; right: boolean; bottom: boolean; left: boolean } {
  const row = Math.floor(cell / size);
  const col = cell % size;
  const region = regions[cell];

  return {
    top: row > 0 && regions[cell - size] !== region,
    right: col + 1 < size && regions[cell + 1] !== region,
    bottom: row + 1 < size && regions[cell + size] !== region,
    left: col > 0 && regions[cell - 1] !== region,
  };
}
