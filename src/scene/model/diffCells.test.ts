import { describe, expect, it } from 'vitest';
import type { CellState } from '../../game/types.ts';
import { MAX_STAGGERED_CRUMBS } from './constants.ts';
import { diffCells } from './diffCells.ts';

function makeGrid(length: number, fill: CellState = 'empty'): CellState[] {
  return Array.from({ length }, () => fill);
}

describe('diffCells', () => {
  it('returns all instant for a new puzzle when prev is null', () => {
    const next: CellState[] = ['empty', 'cookie', 'crumb', 'locked'];
    const result = diffCells(null, next, null, 'easy:0');

    expect(result).toEqual([
      { cell: 0, kind: 'instant', order: 0 },
      { cell: 1, kind: 'instant', order: 0 },
      { cell: 2, kind: 'instant', order: 0 },
      { cell: 3, kind: 'instant', order: 0 },
    ]);
  });

  it('returns all instant when the puzzle key changes', () => {
    const prev: CellState[] = ['empty', 'cookie', 'crumb', 'empty'];
    const next: CellState[] = ['empty', 'crumb', 'cookie', 'locked'];
    const result = diffCells(prev, next, 'easy:0', 'easy:1');

    expect(result).toEqual([
      { cell: 0, kind: 'instant', order: 0 },
      { cell: 1, kind: 'instant', order: 0 },
      { cell: 2, kind: 'instant', order: 0 },
      { cell: 3, kind: 'instant', order: 0 },
    ]);
  });

  it('returns all instant on retry with the same key when cells reset to empty', () => {
    const prev: CellState[] = ['cookie', 'crumb', 'locked', 'empty'];
    const next = makeGrid(4, 'empty');
    const result = diffCells(prev, next, 'easy:0', 'easy:0');

    expect(result).toEqual([
      { cell: 0, kind: 'instant', order: 0 },
      { cell: 1, kind: 'instant', order: 0 },
      { cell: 2, kind: 'instant', order: 0 },
    ]);
  });

  it('returns one cookieIn with order 0 for a single empty to cookie change', () => {
    const prev = makeGrid(9, 'empty');
    const next = makeGrid(9, 'empty');
    next[4] = 'cookie';

    const result = diffCells(prev, next, 'easy:0', 'easy:0');

    expect(result).toEqual([{ cell: 4, kind: 'cookieIn', order: 0 }]);
  });

  it('caps auto-crumbs at 24 staggered crumbIn transitions and marks the other 6 instant', () => {
    const prev = makeGrid(36, 'empty');
    const next = makeGrid(36, 'empty');
    next[2] = 'cookie';
    const crumbCells: number[] = [];
    for (let i = 3; i < 33; i += 1) {
      next[i] = 'crumb';
      crumbCells.push(i);
    }

    const result = diffCells(prev, next, 'medium:0', 'medium:0');

    expect(result).toHaveLength(31);
    expect(result[0]).toEqual({ cell: 2, kind: 'cookieIn', order: 0 });

    const crumbTransitions = result.filter((t) => t.kind === 'crumbIn');
    const instantTransitions = result.filter((t) => t.kind === 'instant');

    expect(crumbTransitions).toHaveLength(MAX_STAGGERED_CRUMBS);
    expect(crumbTransitions).toEqual(
      crumbCells.slice(0, MAX_STAGGERED_CRUMBS).map((cell, idx) => ({
        cell,
        kind: 'crumbIn',
        order: idx + 1,
      })),
    );
    expect(instantTransitions).toEqual(
      crumbCells.slice(MAX_STAGGERED_CRUMBS).map((cell) => ({
        cell,
        kind: 'instant',
        order: 0,
      })),
    );
  });

  it('returns wrong when an empty cell becomes locked', () => {
    const prev = makeGrid(4, 'empty');
    const next = makeGrid(4, 'empty');
    next[2] = 'locked';

    const result = diffCells(prev, next, 'easy:0', 'easy:0');

    expect(result).toEqual([{ cell: 2, kind: 'wrong', order: 0 }]);
  });

  it('returns cookieIn when a crumb becomes a cookie', () => {
    const prev: CellState[] = ['empty', 'crumb', 'empty', 'empty'];
    const next: CellState[] = ['empty', 'cookie', 'empty', 'empty'];

    const result = diffCells(prev, next, 'easy:0', 'easy:0');

    expect(result).toEqual([{ cell: 1, kind: 'cookieIn', order: 0 }]);
  });

  it('returns wrong when a crumb or cookie becomes locked', () => {
    const prevFromCrumb: CellState[] = ['empty', 'crumb', 'empty', 'empty'];
    const nextFromCrumb: CellState[] = ['empty', 'locked', 'empty', 'empty'];
    expect(diffCells(prevFromCrumb, nextFromCrumb, 'easy:0', 'easy:0')).toEqual(
      [{ cell: 1, kind: 'wrong', order: 0 }],
    );

    const prevFromCookie: CellState[] = ['empty', 'empty', 'cookie', 'empty'];
    const nextFromCookie: CellState[] = ['empty', 'empty', 'locked', 'empty'];
    expect(
      diffCells(prevFromCookie, nextFromCookie, 'easy:0', 'easy:0'),
    ).toEqual([{ cell: 2, kind: 'wrong', order: 0 }]);
  });

  it('animates only the lowest cell index when two cookies appear in one diff', () => {
    const prev = makeGrid(6, 'empty');
    const next = makeGrid(6, 'empty');
    next[1] = 'cookie';
    next[4] = 'cookie';

    const result = diffCells(prev, next, 'easy:0', 'easy:0');

    expect(result).toEqual([
      { cell: 1, kind: 'cookieIn', order: 0 },
      { cell: 4, kind: 'instant', order: 0 },
    ]);
  });

  it('returns cookieIn when undo restores a cookie from empty', () => {
    const prev: CellState[] = ['empty', 'empty', 'crumb', 'empty'];
    const next: CellState[] = ['empty', 'cookie', 'crumb', 'empty'];

    const result = diffCells(prev, next, 'easy:0', 'easy:0');

    expect(result).toEqual([{ cell: 1, kind: 'cookieIn', order: 0 }]);
  });

  it('returns instant on removals from cookie or crumb to empty', () => {
    const prev: CellState[] = ['cookie', 'crumb', 'empty', 'empty'];
    const next: CellState[] = ['empty', 'empty', 'empty', 'empty'];

    const result = diffCells(prev, next, 'easy:0', 'easy:0');

    expect(result).toEqual([
      { cell: 0, kind: 'instant', order: 0 },
      { cell: 1, kind: 'instant', order: 0 },
    ]);
  });

  it('omits unchanged cells from the result', () => {
    const prev: CellState[] = ['cookie', 'crumb', 'locked', 'empty', 'empty'];
    const next: CellState[] = ['cookie', 'crumb', 'locked', 'empty', 'crumb'];

    const result = diffCells(prev, next, 'easy:0', 'easy:0');

    expect(result).toEqual([{ cell: 4, kind: 'crumbIn', order: 1 }]);
  });
});
