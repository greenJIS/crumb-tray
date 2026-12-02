import type { Hint } from '../game/hints.ts';
import type { CellState, GameState } from '../game/types.ts';
import type { FeedbackKind } from './sound.ts';

function countState(cells: readonly CellState[], target: CellState): number {
  let count = 0;
  for (let i = 0; i < cells.length; i++) {
    if (cells[i] === target) count += 1;
  }
  return count;
}

/**
 * Maps a state or hint transition to its audio/haptic feedback kind, or null
 * for initial mounts, puzzle switches, retries, timer ticks, and non-playing runs.
 */
export function feedbackKind(
  prev: GameState | null,
  next: GameState | null,
  prevHint: Hint | null,
  hint: Hint | null,
): FeedbackKind | null {
  if (
    prev === null ||
    next === null ||
    prev.puzzle !== next.puzzle ||
    prev.tier !== next.tier ||
    prev.level !== next.level ||
    prev.status !== 'playing' ||
    prev.retried !== next.retried ||
    next.lives > prev.lives ||
    next.hintsLeft > prev.hintsLeft ||
    next.elapsedMs < prev.elapsedMs
  ) {
    return null;
  }

  if (next.lives < prev.lives) {
    return next.status === 'failed' ? 'fail' : 'wrong';
  }

  if (next.status === 'won') {
    return 'win';
  }

  if (next.status !== 'playing') {
    return null;
  }

  if (next.history.length < prev.history.length) {
    return next.history.length === prev.history.length - 1 ? 'undo' : null;
  }

  const cookiesDelta =
    countState(next.cells, 'cookie') - countState(prev.cells, 'cookie');
  if (cookiesDelta > 0) return 'cookie';
  if (cookiesDelta < 0) return 'erase';

  const crumbsDelta =
    countState(next.cells, 'crumb') - countState(prev.cells, 'crumb');
  if (crumbsDelta > 0) return 'crumb';
  if (crumbsDelta < 0) return 'erase';

  if (hint !== null && hint !== prevHint) {
    return 'hint';
  }

  return null;
}
