import {
  type GeneratedPuzzle,
  generatePuzzle,
  type Puzzle,
} from '../engine/index.ts';
import { newGame } from './core.ts';
import type { GameState } from './types.ts';

let cachedEasyPuzzle: GeneratedPuzzle | null = null;

function getEasyPuzzle(): GeneratedPuzzle {
  cachedEasyPuzzle ??= generatePuzzle('easy', 0);
  return cachedEasyPuzzle;
}

/**
 * Builds an easy level-0 game state using a cached puzzle for fast tests.
 */
export function easyGame(hints?: number): GameState {
  return newGame(getEasyPuzzle(), hints);
}

/**
 * Returns the linear cell index of every cookie in `puzzle.solution`.
 */
export function solutionCells(puzzle: Puzzle): number[] {
  return puzzle.solution.map((col, row) => row * puzzle.size + col);
}

/**
 * Returns a cell index in `row` that is not the solution cookie.
 */
export function wrongCell(puzzle: Puzzle, row: number): number {
  return row * puzzle.size + ((puzzle.solution[row] + 1) % puzzle.size);
}
