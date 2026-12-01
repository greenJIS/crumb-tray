import {
  type Puzzle,
  TIER_IDS,
  type TierId,
  TIERS,
  validatePuzzleShape,
} from '../engine/index.ts';
import {
  type CellChange,
  type CellState,
  type GameState,
  type GameStatus,
  type HistoryEntry,
  START_LIVES,
} from '../game/types.ts';
import {
  isFiniteNonNegative,
  isNonNegativeInt,
  isRecord,
  isUnknownArray,
  readEnvelope,
  removeEnvelope,
  STORAGE_KEYS,
  writeEnvelope,
} from './envelope.ts';

const GAME_VERSION = 1;

function isTierId(value: unknown): value is TierId {
  return typeof value === 'string' && TIER_IDS.some((id) => id === value);
}

function isNumberArray(value: unknown): value is number[] {
  return (
    isUnknownArray(value) && value.every((item) => typeof item === 'number')
  );
}

function parsePuzzle(value: unknown): Puzzle | null {
  if (!isRecord(value)) return null;
  if (typeof value.size !== 'number') return null;
  if (!isNumberArray(value.regions)) return null;
  if (!isNumberArray(value.solution)) return null;

  return {
    size: value.size,
    regions: value.regions,
    solution: value.solution,
  };
}

function isCellState(value: unknown): value is CellState {
  return (
    value === 'empty' ||
    value === 'crumb' ||
    value === 'cookie' ||
    value === 'locked'
  );
}

function isHistoryBefore(
  value: unknown,
): value is 'empty' | 'crumb' | 'cookie' {
  return value === 'empty' || value === 'crumb' || value === 'cookie';
}

function isGameStatus(value: unknown): value is GameStatus {
  return value === 'playing' || value === 'won' || value === 'failed';
}

function parseCells(value: unknown, totalCells: number): CellState[] | null {
  if (!isUnknownArray(value) || value.length !== totalCells) return null;
  const cells: CellState[] = [];
  for (const item of value) {
    if (!isCellState(item)) return null;
    cells.push(item);
  }
  return cells;
}

function parseHistory(
  value: unknown,
  totalCells: number,
): HistoryEntry[] | null {
  if (!isUnknownArray(value)) return null;
  const entries: HistoryEntry[] = [];

  for (const rawEntry of value) {
    if (!isRecord(rawEntry) || !isUnknownArray(rawEntry.changes)) return null;
    const changes: CellChange[] = [];

    for (const rawChange of rawEntry.changes) {
      if (!isRecord(rawChange)) return null;
      if (!isNonNegativeInt(rawChange.cell) || rawChange.cell >= totalCells) {
        return null;
      }
      if (!isHistoryBefore(rawChange.before)) return null;
      changes.push({ cell: rawChange.cell, before: rawChange.before });
    }

    entries.push({ changes });
  }

  return entries;
}

function parseGame(data: unknown): GameState | null {
  if (!isRecord(data)) return null;

  if (!isTierId(data.tier)) return null;
  const tier = data.tier;

  const puzzle = parsePuzzle(data.puzzle);
  if (puzzle === null) return null;
  if (validatePuzzleShape(puzzle) !== null) return null;

  const tierConfig = TIERS[tier];
  if (puzzle.size < tierConfig.minSize || puzzle.size > tierConfig.maxSize) {
    return null;
  }

  const totalCells = puzzle.size * puzzle.size;
  const cells = parseCells(data.cells, totalCells);
  if (cells === null) return null;

  if (
    !isNonNegativeInt(data.lives) ||
    data.lives < 1 ||
    data.lives > START_LIVES
  ) {
    return null;
  }

  if (!isNonNegativeInt(data.initialHints)) return null;
  if (!isNonNegativeInt(data.hintsLeft) || data.hintsLeft > data.initialHints) {
    return null;
  }

  if (!isNonNegativeInt(data.level)) return null;
  if (!isFiniteNonNegative(data.elapsedMs)) return null;
  if (typeof data.retried !== 'boolean') return null;

  const history = parseHistory(data.history, totalCells);
  if (history === null) return null;

  if (!isGameStatus(data.status)) return null;

  return {
    puzzle,
    tier,
    level: data.level,
    cells,
    lives: data.lives,
    hintsLeft: data.hintsLeft,
    initialHints: data.initialHints,
    elapsedMs: data.elapsedMs,
    status: data.status,
    history,
    retried: data.retried,
  };
}

/**
 * Loads an in-progress game from localStorage.
 * Rejects malformed saves and clears finished games.
 */
export function loadGame(): GameState | null {
  const state = readEnvelope(STORAGE_KEYS.game, GAME_VERSION, parseGame);
  if (state === null) return null;
  if (state.status !== 'playing') {
    clearGame();
    return null;
  }
  return state;
}

/**
 * Persists the current game state to localStorage.
 */
export function saveGame(state: GameState): void {
  writeEnvelope(STORAGE_KEYS.game, GAME_VERSION, state);
}

/**
 * Removes any saved game from localStorage.
 */
export function clearGame(): void {
  removeEnvelope(STORAGE_KEYS.game);
}
