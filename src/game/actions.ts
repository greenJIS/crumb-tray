import {
  isAdjacent,
  isCorrectCookie,
  isSolved,
  violations,
  type Violation,
} from '../engine/index.ts';
import { cookiesOf } from './core.ts';
import type { ActionSettings } from './settings.ts';
import type { CellChange, CellState, GameState } from './types.ts';

export type ActionEvent =
  | { kind: 'ok' }
  | { kind: 'ignored' }
  | { kind: 'wrong'; cell: number; conflicts: readonly Violation[] };

export interface ActionResult {
  readonly state: GameState;
  readonly event: ActionEvent;
}

function isInRange(state: GameState, cell: number): boolean {
  return Number.isInteger(cell) && cell >= 0 && cell < state.cells.length;
}

function canPlayCell(state: GameState, cell: number): boolean {
  return state.status === 'playing' && isInRange(state, cell);
}

function applyAutoCrumbs(
  state: GameState,
  nextCells: CellState[],
  changes: CellChange[],
  center: number,
  includeRegion: boolean,
): void {
  const { size, regions } = state.puzzle;
  const row = Math.floor(center / size);
  const col = center % size;
  const region = regions[center];

  for (let i = 0; i < nextCells.length; i++) {
    if (nextCells[i] !== 'empty') continue;
    const r = Math.floor(i / size);
    const c = i % size;
    const inScope =
      r === row ||
      c === col ||
      isAdjacent(center, i, size) ||
      (includeRegion && regions[i] === region);
    if (!inScope) continue;
    changes.push({ cell: i, before: 'empty' });
    nextCells[i] = 'crumb';
  }
}

function placeCorrectCookie(
  state: GameState,
  cell: number,
  settings: ActionSettings,
): ActionResult {
  const nextCells = [...state.cells];
  const changes: CellChange[] = [{ cell, before: state.cells[cell] }];
  nextCells[cell] = 'cookie';

  if (settings.autoCrumbs) {
    applyAutoCrumbs(state, nextCells, changes, cell, settings.autoCrumbsRegion);
  }

  const nextState: GameState = {
    ...state,
    cells: nextCells,
    history: [...state.history, { changes }],
  };

  const status = isSolved(state.puzzle, cookiesOf(nextState))
    ? 'won'
    : 'playing';

  return {
    state: status === nextState.status ? nextState : { ...nextState, status },
    event: { kind: 'ok' },
  };
}

function placeWrongCookie(state: GameState, cell: number): ActionResult {
  const nextCells = [...state.cells];
  nextCells[cell] = 'locked';
  const lives = state.lives - 1;
  const status = lives <= 0 ? 'failed' : 'playing';
  const conflicts = violations(state.puzzle, [...cookiesOf(state), cell]);

  return {
    state: {
      ...state,
      cells: nextCells,
      lives,
      status,
    },
    event: { kind: 'wrong', cell, conflicts },
  };
}

/**
 * Adds crumbs to empty cells or removes crumbs from crumb cells in one history entry.
 */
export function paintCrumbs(
  state: GameState,
  cells: readonly number[],
  add: boolean,
): GameState {
  if (state.status !== 'playing') return state;

  const from: CellState = add ? 'empty' : 'crumb';
  const to: CellState = add ? 'crumb' : 'empty';
  const nextCells = [...state.cells];
  const changes: CellChange[] = [];

  for (const cell of cells) {
    if (!isInRange(state, cell) || nextCells[cell] !== from) continue;
    changes.push({ cell, before: from });
    nextCells[cell] = to;
  }

  if (changes.length === 0) return state;

  return {
    ...state,
    cells: nextCells,
    history: [...state.history, { changes }],
  };
}

/**
 * Toggles a single cell between empty and crumb, leaving cookies and locked cells untouched.
 */
export function toggleCrumb(state: GameState, cell: number): GameState {
  if (!canPlayCell(state, cell)) return state;
  const current = state.cells[cell];
  if (current !== 'empty' && current !== 'crumb') return state;
  return paintCrumbs(state, [cell], current === 'empty');
}

/**
 * Places or removes a cookie at `cell`, applying auto-crumbs, life loss, and win/fail transitions.
 */
export function placeCookie(
  state: GameState,
  cell: number,
  settings: ActionSettings,
): ActionResult {
  if (!canPlayCell(state, cell) || state.cells[cell] === 'locked') {
    return { state, event: { kind: 'ignored' } };
  }

  if (state.cells[cell] === 'cookie') {
    const nextCells = [...state.cells];
    nextCells[cell] = 'empty';
    return {
      state: {
        ...state,
        cells: nextCells,
        history: [...state.history, { changes: [{ cell, before: 'cookie' }] }],
      },
      event: { kind: 'ok' },
    };
  }

  if (isCorrectCookie(state.puzzle, cell)) {
    return placeCorrectCookie(state, cell, settings);
  }

  return placeWrongCookie(state, cell);
}

/**
 * Reverts the last history entry while keeping locked cells and lives unchanged.
 */
export function undo(state: GameState): GameState {
  if (state.status !== 'playing' || state.history.length === 0) {
    return state;
  }

  const lastEntry = state.history[state.history.length - 1];
  const nextHistory = state.history.slice(0, -1);
  let nextCells: CellState[] | null = null;

  for (const { cell, before } of lastEntry.changes) {
    if (state.cells[cell] === 'locked') continue;
    nextCells ??= [...state.cells];
    nextCells[cell] = before;
  }

  return {
    ...state,
    cells: nextCells ?? state.cells,
    history: nextHistory,
  };
}
