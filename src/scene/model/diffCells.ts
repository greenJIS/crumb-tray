import type { CellState } from '../../game/types.ts';
import { MAX_STAGGERED_CRUMBS } from './constants.ts';

export type TransitionKind = 'cookieIn' | 'crumbIn' | 'wrong' | 'instant';

export interface Transition {
  readonly cell: number;
  readonly kind: TransitionKind;
  readonly order: number;
}

function classifyCellChange(
  before: CellState,
  after: CellState,
): TransitionKind {
  if (after === 'cookie' && (before === 'empty' || before === 'crumb')) {
    return 'cookieIn';
  }
  if (after === 'crumb' && before === 'empty') {
    return 'crumbIn';
  }
  if (after === 'locked') {
    return 'wrong';
  }
  return 'instant';
}

export function diffCells(
  prev: readonly CellState[] | null,
  next: readonly CellState[],
  prevKey: string | null,
  nextKey: string,
): readonly Transition[] {
  if (prev === null || prevKey !== nextKey || prev.length !== next.length) {
    return next.map((_, cell) => ({ cell, kind: 'instant', order: 0 }));
  }

  const transitions: Transition[] = [];
  let hasPrimary = false;
  let crumbCount = 0;

  for (let cell = 0; cell < next.length; cell += 1) {
    const before = prev[cell];
    const after = next[cell];
    if (before === after) {
      continue;
    }

    const rawKind = classifyCellChange(before, after);
    if (rawKind === 'cookieIn' || rawKind === 'wrong') {
      if (hasPrimary) {
        transitions.push({ cell, kind: 'instant', order: 0 });
      } else {
        hasPrimary = true;
        transitions.push({ cell, kind: rawKind, order: 0 });
      }
      continue;
    }

    if (rawKind === 'crumbIn') {
      if (crumbCount < MAX_STAGGERED_CRUMBS) {
        crumbCount += 1;
        transitions.push({ cell, kind: 'crumbIn', order: crumbCount });
      } else {
        transitions.push({ cell, kind: 'instant', order: 0 });
      }
      continue;
    }

    transitions.push({ cell, kind: 'instant', order: 0 });
  }

  return transitions;
}
