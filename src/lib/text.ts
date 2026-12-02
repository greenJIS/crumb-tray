import type { Puzzle, TechniqueName } from '../engine/index.ts';
import type { Hint } from '../game/hints.ts';
import type { CellState, GameState } from '../game/types.ts';

export const REGION_NAMES: readonly string[] = [
  'vanilla',
  'chocolate',
  'strawberry',
  'mint',
  'blueberry',
  'lemon',
  'caramel',
  'lavender',
  'peach',
  'matcha',
  'raspberry',
  'tangerine',
  'seafoam',
  'honey',
  'sky',
  'coconut',
];

export const NO_HINT_TEXT = 'No hint available right now.';
export const NOTICE_NEED_DOUBLE_TAP = 'Double tap to place a cookie.';
export const NOTICE_NEED_HOLD = 'Press and hold to place a cookie.';
export const SCENE_FALLBACK_TEXT =
  '3D view is unavailable. Showing the flat board.';
export const TRAY_VIEW_LABEL = 'Tray view';
export const ZOOM_OUT_LABEL = 'Zoom out';
export const ZOOM_IN_LABEL = 'Zoom in';
export const ZOOM_FIT_LABEL = 'Fit';
export const MOVE_MODE_LABEL = 'Move';

export const TECHNIQUE_TEXT: Record<TechniqueName, string> = {
  'single-in-region':
    'Single in region: only one open cell remains in this region.',
  'single-in-row': 'Single in row: only one open cell remains in this row.',
  'single-in-column':
    'Single in column: only one open cell remains in this column.',
  'region-in-line':
    'Region in line: all spots for a region lie on one line, ruling out other cells on that line.',
  'line-in-region':
    'Line in region: all spots on a line lie in one region, ruling out other cells in that region.',
  'adjacent-block':
    'Adjacent block: placing a cookie here would block every remaining spot in another unit.',
  'subset-2':
    'Subset of 2: two units share the same two lines or regions, ruling out other cells there.',
  'subset-3':
    'Subset of 3: three units share the same three lines or regions, ruling out other cells there.',
  'subset-4':
    'Subset of 4: four units share the same four lines or regions, ruling out other cells there.',
  contradiction:
    'Contradiction: placing a cookie here leads to an impossible board.',
};

const CELL_STATE_LABEL: Record<CellState, string> = {
  empty: 'empty',
  crumb: 'crumb',
  cookie: 'cookie',
  locked: 'locked crumb',
};

function formatRowCol(cell: number, size: number): string {
  const row = Math.floor(cell / size) + 1;
  const col = (cell % size) + 1;
  return `row ${row}, column ${col}`;
}

function regionName(region: number): string {
  return REGION_NAMES[region] ?? `region ${region}`;
}

/**
 * Formats a human-readable message describing a hint.
 */
export function hintText(hint: Hint, size?: number): string {
  if (hint.kind === 'wrong-crumbs') {
    const count = hint.cells.length;
    return count === 1
      ? '1 crumb rules out a cookie spot.'
      : `${count} crumbs rule out cookie spots.`;
  }

  if (hint.kind === 'region') {
    return `Focus on the ${regionName(hint.region)} region next.`;
  }

  const { technique } = hint.step;
  const detail = TECHNIQUE_TEXT[technique];
  if (hint.cells.length === 0) {
    return `${technique}: ${detail}`;
  }

  if (size !== undefined && Number.isInteger(size) && size > 0) {
    const coords = hint.cells
      .map((cell) => formatRowCol(cell, size))
      .join('; ');
    return `${technique}: ${detail} (${coords})`;
  }

  const cells = hint.cells.map((cell) => `#${cell + 1}`).join(', ');
  const noun = hint.cells.length === 1 ? 'cell' : 'cells';
  return `${technique}: ${detail} (${noun} ${cells})`;
}

export interface CellLabelFlags {
  conflict: boolean;
  hint: boolean;
}

/**
 * Formats an accessible label for a board cell with 1-based row and column.
 */
export function cellLabel(
  puzzle: Puzzle,
  cells: readonly CellState[],
  cell: number,
  flags?: CellLabelFlags,
): string {
  const coords = formatRowCol(cell, puzzle.size);
  const region = regionName(puzzle.regions[cell]);
  const state = CELL_STATE_LABEL[cells[cell]];
  let label = `${coords}, region ${region}, ${state}`;
  if (flags?.conflict) label += ', conflict';
  if (flags?.hint) label += ', hint';
  return label;
}

interface CellStateDiff {
  delta: number;
  firstAdded: number;
  firstRemoved: number;
}

function diffCellState(
  prev: readonly CellState[],
  next: readonly CellState[],
  target: CellState,
): CellStateDiff {
  let delta = 0;
  let firstAdded = -1;
  let firstRemoved = -1;
  for (let i = 0; i < next.length; i++) {
    const was = prev[i] === target;
    const is = next[i] === target;
    if (!was && is) {
      delta += 1;
      if (firstAdded === -1) firstAdded = i;
    } else if (was && !is) {
      delta -= 1;
      if (firstRemoved === -1) firstRemoved = i;
    }
  }
  return { delta, firstAdded, firstRemoved };
}

function formatMarkDelta(
  diff: CellStateDiff,
  size: number,
  noun: string,
  addVerb: string,
  removeVerb: string,
): string {
  if (diff.delta > 0) {
    if (diff.delta === 1 && diff.firstAdded !== -1) {
      return `${noun} ${addVerb}, ${formatRowCol(diff.firstAdded, size)}.`;
    }
    return `${diff.delta} ${noun.toLowerCase()}s ${addVerb}.`;
  }
  const removed = -diff.delta;
  if (removed === 1 && diff.firstRemoved !== -1) {
    return `${noun} ${removeVerb}, ${formatRowCol(diff.firstRemoved, size)}.`;
  }
  return `${removed} ${noun.toLowerCase()}s ${removeVerb}.`;
}

/**
 * Formats a screen-reader announcement for a gameplay state or hint change,
 * returning null for ticks, resets, puzzle switches, and end-of-game states.
 */
export function announcement(
  prev: GameState | null,
  next: GameState,
  prevHint: Hint | null,
  hint: Hint | null,
): string | null {
  if (
    prev === null ||
    prev.puzzle !== next.puzzle ||
    prev.status !== 'playing' ||
    prev.retried !== next.retried ||
    next.status !== 'playing'
  ) {
    return null;
  }

  const { size } = next.puzzle;

  if (next.lives < prev.lives) {
    const locked = diffCellState(prev.cells, next.cells, 'locked');
    if (locked.firstAdded === -1) return null;
    const unit = next.lives === 1 ? 'life' : 'lives';
    return `Wrong cookie, ${formatRowCol(locked.firstAdded, size)}. ${next.lives} ${unit} left.`;
  }

  const cookies = diffCellState(prev.cells, next.cells, 'cookie');
  if (cookies.delta !== 0) {
    return formatMarkDelta(cookies, size, 'Cookie', 'placed', 'removed');
  }

  const crumbs = diffCellState(prev.cells, next.cells, 'crumb');
  if (crumbs.delta !== 0) {
    return formatMarkDelta(crumbs, size, 'Crumb', 'added', 'removed');
  }

  if (hint !== null && hint !== prevHint) {
    return `Hint: ${hintText(hint, size)}`;
  }

  return null;
}
