import type { Puzzle, TierId } from '../engine/index.ts';

export type CellState = 'empty' | 'crumb' | 'cookie' | 'locked';

export type GameStatus = 'playing' | 'won' | 'failed';

export interface CellChange {
  readonly cell: number;
  readonly before: CellState;
}

export interface HistoryEntry {
  readonly changes: readonly CellChange[];
}

export interface GameState {
  readonly puzzle: Puzzle;
  readonly tier: TierId;
  readonly level: number;
  readonly cells: readonly CellState[];
  readonly lives: number;
  readonly hintsLeft: number;
  readonly initialHints: number;
  readonly elapsedMs: number;
  readonly status: GameStatus;
  readonly history: readonly HistoryEntry[];
  readonly retried: boolean;
}

export const START_LIVES = 3;

export const BASE_HINTS = 3;
