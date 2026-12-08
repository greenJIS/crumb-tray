import {
  findHint,
  findWrongCrumbs,
  mostConstrainedRegion,
  type Step,
} from '../engine/index.ts';
import { paintCrumbs, placeCookie } from './actions.ts';
import { cookiesOf, crumbsOf } from './core.ts';
import type { ActionSettings } from './settings.ts';
import type { GameState } from './types.ts';

export type Hint =
  | { kind: 'wrong-crumbs'; cells: readonly number[] }
  | { kind: 'step'; step: Step; cells: readonly number[] }
  | { kind: 'region'; region: number; cells: readonly number[] };

function stepHint(state: GameState, step: Step): Hint | null {
  if (step.place !== null) {
    return { kind: 'step', step, cells: [step.place] };
  }
  const hasEmpty = step.eliminate.some((cell) => state.cells[cell] === 'empty');
  if (!hasEmpty) return null;
  return { kind: 'step', step, cells: step.eliminate };
}

function emptyCellsInRegion(state: GameState, region: number): number[] {
  const { regions } = state.puzzle;
  const result: number[] = [];
  for (let i = 0; i < state.cells.length; i++) {
    if (regions[i] === region && state.cells[i] === 'empty') {
      result.push(i);
    }
  }
  return result;
}

/**
 * Finds the next hint for a playing game without spending hints or mutating state.
 */
export function requestHint(state: GameState): Hint | null {
  if (state.status !== 'playing' || state.hintsLeft <= 0) return null;

  const wrong = findWrongCrumbs(state.puzzle, crumbsOf(state));
  if (wrong.length > 0) {
    return { kind: 'wrong-crumbs', cells: wrong };
  }

  const cookies = cookiesOf(state);
  const step = findHint(state.puzzle, cookies);
  if (step !== null) {
    const resolved = stepHint(state, step);
    if (resolved !== null) return resolved;
  }

  const region = mostConstrainedRegion(state.puzzle, cookies);
  if (region === null) return null;

  return { kind: 'region', region, cells: emptyCellsInRegion(state, region) };
}

/**
 * Applies a previously requested hint, charging 1 hint only when the board changes.
 */
export function applyHint(
  state: GameState,
  hint: Hint,
  settings: ActionSettings,
): GameState {
  if (state.status !== 'playing' || state.hintsLeft <= 0) {
    return state;
  }

  let next = state;
  if (hint.kind === 'wrong-crumbs') {
    next = paintCrumbs(state, hint.cells, false);
  } else if (hint.kind === 'step') {
    if (hint.step.place !== null) {
      next =
        state.cells[hint.step.place] === 'cookie'
          ? state
          : placeCookie(state, hint.step.place, settings).state;
    } else {
      next = paintCrumbs(state, hint.cells, true);
    }
  }

  if (next === state) return state;

  return {
    ...next,
    hintsLeft: state.hintsLeft - 1,
  };
}
