import { describe, expect, it } from 'vitest';
import { isAdjacent, type Puzzle } from '../engine/index.ts';
import { paintCrumbs, placeCookie, toggleCrumb, undo } from './actions.ts';
import { cookiesOf, crumbsOf } from './core.ts';
import { DEFAULT_SETTINGS, type ActionSettings } from './settings.ts';
import { easyGame, solutionCells, wrongCell } from './testing.ts';

const AUTO_ON: ActionSettings = {
  autoCrumbs: true,
  autoCrumbsRegion: false,
};

const AUTO_REGION: ActionSettings = {
  autoCrumbs: true,
  autoCrumbsRegion: true,
};

const AUTO_OFF: ActionSettings = {
  autoCrumbs: false,
  autoCrumbsRegion: false,
};

function expectedAutoCrumbCells(
  puzzle: Puzzle,
  center: number,
  includeRegion: boolean,
): number[] {
  const size = puzzle.size;
  const row = Math.floor(center / size);
  const col = center % size;
  const region = puzzle.regions[center];
  const result: number[] = [];

  for (let i = 0; i < size * size; i++) {
    if (i === center) continue;
    const r = Math.floor(i / size);
    const c = i % size;
    const hit =
      r === row ||
      c === col ||
      isAdjacent(center, i, size) ||
      (includeRegion && puzzle.regions[i] === region);
    if (hit) {
      result.push(i);
    }
  }
  return result;
}

describe('toggleCrumb', () => {
  it('cycles empty -> crumb -> empty with one history entry per change', () => {
    const start = easyGame();
    const s1 = toggleCrumb(start, 0);

    expect(s1).not.toBe(start);
    expect(s1.cells[0]).toBe('crumb');
    expect(s1.history).toEqual([{ changes: [{ cell: 0, before: 'empty' }] }]);

    const s2 = toggleCrumb(s1, 0);
    expect(s2.cells[0]).toBe('empty');
    expect(s2.history).toEqual([
      { changes: [{ cell: 0, before: 'empty' }] },
      { changes: [{ cell: 0, before: 'crumb' }] },
    ]);
  });

  it('returns the same reference for cookie, locked, or out-of-range cells', () => {
    const start = easyGame();
    const sol = solutionCells(start.puzzle);
    const wrong = wrongCell(start.puzzle, 0);

    const withCookie = placeCookie(start, sol[0], AUTO_OFF).state;
    const withLocked = placeCookie(withCookie, wrong, AUTO_OFF).state;

    expect(toggleCrumb(withLocked, sol[0])).toBe(withLocked);
    expect(toggleCrumb(withLocked, wrong)).toBe(withLocked);
    expect(toggleCrumb(withLocked, -1)).toBe(withLocked);
    expect(toggleCrumb(withLocked, withLocked.cells.length)).toBe(withLocked);
    expect(toggleCrumb(withLocked, 1.5)).toBe(withLocked);
  });
});

describe('paintCrumbs', () => {
  it('adds crumbs only to empty cells in one history entry and skips duplicates and out-of-range', () => {
    const start = easyGame();
    const sol = solutionCells(start.puzzle);
    const wrong = wrongCell(start.puzzle, 0);
    const existingCrumb = wrongCell(start.puzzle, 1);

    let s = placeCookie(start, sol[0], AUTO_OFF).state;
    s = placeCookie(s, wrong, AUTO_OFF).state;
    s = toggleCrumb(s, existingCrumb);

    const targetEmpty1 = wrongCell(start.puzzle, 2);
    const targetEmpty2 = wrongCell(start.puzzle, 3);
    const prevHistoryLen = s.history.length;

    const painted = paintCrumbs(
      s,
      [
        sol[0],
        wrong,
        existingCrumb,
        targetEmpty1,
        targetEmpty1,
        targetEmpty2,
        -1,
        s.cells.length,
      ],
      true,
    );

    expect(painted).not.toBe(s);
    expect(painted.cells[sol[0]]).toBe('cookie');
    expect(painted.cells[wrong]).toBe('locked');
    expect(painted.cells[existingCrumb]).toBe('crumb');
    expect(painted.cells[targetEmpty1]).toBe('crumb');
    expect(painted.cells[targetEmpty2]).toBe('crumb');
    expect(painted.history).toHaveLength(prevHistoryLen + 1);
    expect(painted.history[painted.history.length - 1]).toEqual({
      changes: [
        { cell: targetEmpty1, before: 'empty' },
        { cell: targetEmpty2, before: 'empty' },
      ],
    });
  });

  it('removes only crumbs in one history entry', () => {
    const start = easyGame();
    const sol = solutionCells(start.puzzle);
    const wrong = wrongCell(start.puzzle, 0);
    const crumbA = wrongCell(start.puzzle, 1);
    const crumbB = wrongCell(start.puzzle, 2);
    const emptyC = wrongCell(start.puzzle, 3);

    let s = placeCookie(start, sol[0], AUTO_OFF).state;
    s = placeCookie(s, wrong, AUTO_OFF).state;
    s = paintCrumbs(s, [crumbA, crumbB], true);
    const prevHistoryLen = s.history.length;

    const erased = paintCrumbs(
      s,
      [sol[0], wrong, crumbA, crumbB, emptyC],
      false,
    );

    expect(erased.cells[sol[0]]).toBe('cookie');
    expect(erased.cells[wrong]).toBe('locked');
    expect(erased.cells[emptyC]).toBe('empty');
    expect(erased.cells[crumbA]).toBe('empty');
    expect(erased.cells[crumbB]).toBe('empty');
    expect(erased.history).toHaveLength(prevHistoryLen + 1);
    expect(erased.history[erased.history.length - 1]).toEqual({
      changes: [
        { cell: crumbA, before: 'crumb' },
        { cell: crumbB, before: 'crumb' },
      ],
    });
  });

  it('returns the same reference on no-op without adding a history entry', () => {
    const start = easyGame();
    const c1 = wrongCell(start.puzzle, 0);
    const s = toggleCrumb(start, c1);

    expect(paintCrumbs(s, [], true)).toBe(s);
    expect(paintCrumbs(s, [c1, -1, 999], true)).toBe(s);
    expect(paintCrumbs(start, [0, 1], false)).toBe(start);
  });
});

describe('placeCookie', () => {
  it('places a correct cookie with autoCrumbs, leaving existing locked, cookie, and crumb cells intact', () => {
    const start = easyGame();
    const { puzzle } = start;
    const sol = solutionCells(puzzle);

    // Place a locked cell and a crumb in row 0 (same row as sol[0]) before placing sol[0].
    const row0Wrong = wrongCell(puzzle, 0);
    // Also place a pre-existing correct cookie at sol[2] (non-adjacent, diff row/col from sol[0]).
    let s = placeCookie(start, sol[2], AUTO_OFF).state;
    s = placeCookie(s, row0Wrong, AUTO_OFF).state;
    const existingCrumb =
      puzzle.size + ((puzzle.solution[0] + 1) % puzzle.size);
    s = toggleCrumb(s, existingCrumb);
    const historyBefore = s.history.length;

    const result = placeCookie(s, sol[0], AUTO_ON);
    expect(result.event).toEqual({ kind: 'ok' });

    const next = result.state;
    expect(next.cells[sol[0]]).toBe('cookie');
    expect(next.cells[sol[2]]).toBe('cookie');
    expect(next.cells[row0Wrong]).toBe('locked');
    expect(next.cells[existingCrumb]).toBe('crumb');
    expect(next.history).toHaveLength(historyBefore + 1);

    const expectedCrumbs = expectedAutoCrumbCells(puzzle, sol[0], false).filter(
      (idx) => idx !== sol[2] && idx !== row0Wrong,
    );
    for (const idx of expectedCrumbs) {
      expect(next.cells[idx]).toBe('crumb');
    }

    const lastChanges = next.history[next.history.length - 1].changes;
    expect(lastChanges.some((c) => c.cell === existingCrumb)).toBe(false);
    expect(lastChanges.some((c) => c.cell === row0Wrong)).toBe(false);
    expect(lastChanges.some((c) => c.cell === sol[2])).toBe(false);

    // Cells outside row, col, and 8 neighbours remain empty when autoCrumbsRegion is false
    const expectedSet = new Set([
      sol[0],
      sol[2],
      row0Wrong,
      existingCrumb,
      ...expectedCrumbs,
    ]);
    for (let i = 0; i < next.cells.length; i++) {
      if (!expectedSet.has(i)) {
        expect(next.cells[i]).toBe('empty');
      }
    }
  });

  it('adds region cells when autoCrumbsRegion is true', () => {
    const start = easyGame();
    const { puzzle } = start;
    const sol = solutionCells(puzzle);

    const rowWithExtraRegion = sol.findIndex((cell) => {
      const withRegion = expectedAutoCrumbCells(puzzle, cell, true);
      const withoutRegion = expectedAutoCrumbCells(puzzle, cell, false);
      return withRegion.length > withoutRegion.length;
    });
    expect(rowWithExtraRegion).toBeGreaterThanOrEqual(0);

    const target = sol[rowWithExtraRegion];
    const result = placeCookie(start, target, AUTO_REGION);
    expect(result.event).toEqual({ kind: 'ok' });

    const expectedCrumbs = expectedAutoCrumbCells(puzzle, target, true);
    expect(crumbsOf(result.state)).toEqual(expectedCrumbs);
  });

  it('adds no auto-crumbs when autoCrumbs is false', () => {
    const start = easyGame();
    const sol = solutionCells(start.puzzle);

    const res1 = placeCookie(start, sol[0], AUTO_OFF);
    expect(res1.event).toEqual({ kind: 'ok' });
    expect(cookiesOf(res1.state)).toEqual([sol[0]]);
    expect(crumbsOf(res1.state)).toEqual([]);
    expect(res1.state.history).toEqual([
      { changes: [{ cell: sol[0], before: 'empty' }] },
    ]);

    const res2 = placeCookie(start, sol[0], {
      autoCrumbs: false,
      autoCrumbsRegion: true,
    });
    expect(crumbsOf(res2.state)).toEqual([]);
  });

  it('removes an existing cookie and keeps existing crumbs', () => {
    const start = easyGame();
    const sol = solutionCells(start.puzzle);

    const placed = placeCookie(start, sol[0], AUTO_ON).state;
    const crumbsBefore = crumbsOf(placed);
    expect(crumbsBefore.length).toBeGreaterThan(0);

    const removed = placeCookie(placed, sol[0], DEFAULT_SETTINGS);
    expect(removed.event).toEqual({ kind: 'ok' });
    expect(removed.state.cells[sol[0]]).toBe('empty');
    expect(crumbsOf(removed.state)).toEqual(crumbsBefore);
    expect(removed.state.history[removed.state.history.length - 1]).toEqual({
      changes: [{ cell: sol[0], before: 'cookie' }],
    });
  });

  it('handles a wrong cookie in the same column as an existing correct cookie', () => {
    const start = easyGame();
    const { puzzle } = start;
    const sol = solutionCells(puzzle);
    const s1 = placeCookie(start, sol[0], AUTO_OFF).state;
    const historyBefore = s1.history.length;

    const wrongInSameCol = puzzle.size + puzzle.solution[0];
    const result = placeCookie(s1, wrongInSameCol, AUTO_ON);

    expect(result.state.lives).toBe(2);
    expect(result.state.status).toBe('playing');
    expect(result.state.cells[wrongInSameCol]).toBe('locked');
    expect(result.state.history).toHaveLength(historyBefore);
    expect(result.event.kind).toBe('wrong');
    if (result.event.kind === 'wrong') {
      expect(result.event.cell).toBe(wrongInSameCol);
      expect(result.event.conflicts.some((c) => c.kind === 'column')).toBe(
        true,
      );
    }
  });

  it('ignores placing on a locked or out-of-range cell', () => {
    const start = easyGame();
    const wrong = wrongCell(start.puzzle, 0);
    const afterWrong = placeCookie(start, wrong, AUTO_OFF).state;

    const onLocked = placeCookie(afterWrong, wrong, AUTO_ON);
    expect(onLocked.event).toEqual({ kind: 'ignored' });
    expect(onLocked.state).toBe(afterWrong);

    const onNegative = placeCookie(afterWrong, -1, AUTO_ON);
    expect(onNegative.event).toEqual({ kind: 'ignored' });
    expect(onNegative.state).toBe(afterWrong);

    const onTooLarge = placeCookie(
      afterWrong,
      afterWrong.cells.length,
      AUTO_ON,
    );
    expect(onTooLarge.event).toEqual({ kind: 'ignored' });
    expect(onTooLarge.state).toBe(afterWrong);
  });

  it('sets status to failed after three wrong cookies, and locks further actions', () => {
    const start = easyGame();
    const w0 = wrongCell(start.puzzle, 0);
    const w1 = wrongCell(start.puzzle, 1);
    const w2 = wrongCell(start.puzzle, 2);
    const sol = solutionCells(start.puzzle);

    // Give it a history entry first so we can verify undo returns the same reference after failure.
    let s = placeCookie(start, sol[0], AUTO_OFF).state;
    s = placeCookie(s, w0, AUTO_OFF).state;
    expect(s.lives).toBe(2);
    expect(s.status).toBe('playing');

    s = placeCookie(s, w1, AUTO_OFF).state;
    expect(s.lives).toBe(1);
    expect(s.status).toBe('playing');

    const failRes = placeCookie(s, w2, AUTO_OFF);
    expect(failRes.event.kind).toBe('wrong');
    const failed = failRes.state;
    expect(failed.lives).toBe(0);
    expect(failed.status).toBe('failed');

    expect(toggleCrumb(failed, w0 + 1)).toBe(failed);
    expect(paintCrumbs(failed, [w0 + 1], true)).toBe(failed);
    const postFailPlace = placeCookie(failed, sol[1], AUTO_ON);
    expect(postFailPlace.event).toEqual({ kind: 'ignored' });
    expect(postFailPlace.state).toBe(failed);
    expect(undo(failed)).toBe(failed);
  });

  it('sets status to won when every solution cell holds a cookie', () => {
    let s = easyGame();
    const sol = solutionCells(s.puzzle);

    for (let i = 0; i < sol.length - 1; i++) {
      const res = placeCookie(s, sol[i], AUTO_ON);
      expect(res.event).toEqual({ kind: 'ok' });
      expect(res.state.status).toBe('playing');
      s = res.state;
    }

    const winning = placeCookie(s, sol[sol.length - 1], AUTO_ON);
    expect(winning.event).toEqual({ kind: 'ok' });
    expect(winning.state.status).toBe('won');

    expect(toggleCrumb(winning.state, 0)).toBe(winning.state);
    expect(paintCrumbs(winning.state, [0], false)).toBe(winning.state);
    expect(placeCookie(winning.state, sol[0], AUTO_OFF)).toEqual({
      state: winning.state,
      event: { kind: 'ignored' },
    });
    expect(undo(winning.state)).toBe(winning.state);
  });
});

describe('undo', () => {
  it('returns the same reference when history is empty', () => {
    const start = easyGame();
    expect(undo(start)).toBe(start);
  });

  it('reverts a placement together with its auto-crumbs', () => {
    const start = easyGame();
    const sol = solutionCells(start.puzzle);

    const placed = placeCookie(start, sol[0], AUTO_ON).state;
    expect(cookiesOf(placed)).toEqual([sol[0]]);
    expect(crumbsOf(placed).length).toBeGreaterThan(0);

    const reverted = undo(placed);
    expect(cookiesOf(reverted)).toEqual([]);
    expect(crumbsOf(reverted)).toEqual([]);
    expect(reverted.cells).toEqual(start.cells);
    expect(reverted.history).toEqual([]);
  });

  it('restores a crumb that a cookie was placed over', () => {
    const start = easyGame();
    const sol = solutionCells(start.puzzle);

    const withCrumb = toggleCrumb(start, sol[0]);
    const placed = placeCookie(withCrumb, sol[0], AUTO_ON).state;
    expect(placed.cells[sol[0]]).toBe('cookie');

    const reverted = undo(placed);
    expect(reverted.cells[sol[0]]).toBe('crumb');
    expect(crumbsOf(reverted)).toEqual([sol[0]]);
    expect(cookiesOf(reverted)).toEqual([]);
  });

  it('keeps a locked cell locked and leaves lives unchanged on undo after crumb -> wrong cookie -> undo', () => {
    const start = easyGame();
    const x = wrongCell(start.puzzle, 0);

    const crumbed = toggleCrumb(start, x);
    expect(crumbed.cells[x]).toBe('crumb');
    expect(crumbed.history).toHaveLength(1);

    const wronged = placeCookie(crumbed, x, AUTO_OFF).state;
    expect(wronged.cells[x]).toBe('locked');
    expect(wronged.lives).toBe(2);
    expect(wronged.history).toHaveLength(1);

    const undone = undo(wronged);
    expect(undone.cells[x]).toBe('locked');
    expect(undone.lives).toBe(2);
    expect(undone.history).toEqual([]);
  });
});
