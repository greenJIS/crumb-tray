import { describe, expect, it } from 'vitest';
import {
  generatePuzzle,
  type Puzzle,
  type TechniqueName,
} from '../engine/index.ts';
import {
  paintCrumbs,
  placeCookie,
  toggleCrumb,
  undo,
} from '../game/actions.ts';
import { newGame, resetGame } from '../game/core.ts';
import { type Hint, requestHint } from '../game/hints.ts';
import type { ActionSettings } from '../game/settings.ts';
import { easyGame, solutionCells, wrongCell } from '../game/testing.ts';
import type { CellState, GameState } from '../game/types.ts';
import {
  announcement,
  cellLabel,
  hintText,
  NO_HINT_TEXT,
  NOTICE_NEED_DOUBLE_TAP,
  NOTICE_NEED_HOLD,
  REGION_NAMES,
  SCENE_FALLBACK_TEXT,
  TECHNIQUE_TEXT,
} from './text.ts';

const ALL_TECHNIQUES: readonly TechniqueName[] = [
  'single-in-region',
  'single-in-row',
  'single-in-column',
  'region-in-line',
  'line-in-region',
  'adjacent-block',
  'subset-2',
  'subset-3',
  'subset-4',
  'contradiction',
];

describe('TECHNIQUE_TEXT', () => {
  it('provides a non-empty string for every TechniqueName', () => {
    const typed: Record<TechniqueName, string> = TECHNIQUE_TEXT;
    for (const name of ALL_TECHNIQUES) {
      expect(typeof typed[name]).toBe('string');
      expect(typed[name].trim().length).toBeGreaterThan(0);
    }
    expect(Object.keys(typed)).toHaveLength(ALL_TECHNIQUES.length);
  });
});

describe('hintText', () => {
  it('returns non-empty text for wrong-crumbs naming the count', () => {
    const hint: Hint = { kind: 'wrong-crumbs', cells: [1, 4] };
    const text = hintText(hint);
    expect(text.trim().length).toBeGreaterThan(0);
    expect(text).toContain('2');
  });

  it('returns non-empty text for step naming the technique and coordinates when size is given', () => {
    const hint: Hint = {
      kind: 'step',
      step: {
        level: 1,
        technique: 'single-in-region',
        place: 14,
        eliminate: [],
        regions: [3],
        lines: [],
      },
      cells: [14],
    };

    const plain = hintText(hint);
    expect(plain.trim().length).toBeGreaterThan(0);
    expect(plain).toContain('single-in-region');
    expect(plain).toContain(TECHNIQUE_TEXT['single-in-region']);

    const withSize = hintText(hint, 5);
    expect(withSize).toContain('single-in-region');
    expect(withSize).toContain('row 3, column 5');
  });

  it('returns non-empty text for region naming the region from REGION_NAMES', () => {
    const hint: Hint = { kind: 'region', region: 3, cells: [10, 11] };
    const text = hintText(hint);
    expect(text.trim().length).toBeGreaterThan(0);
    expect(text).toContain(REGION_NAMES[3]);
  });
});

describe('REGION_NAMES and constants', () => {
  it('lists 16 unique region names in exact order', () => {
    expect(REGION_NAMES).toEqual([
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
    ]);
    expect(new Set(REGION_NAMES).size).toBe(16);
  });

  it('exports the expected notice and empty-hint strings', () => {
    expect(NO_HINT_TEXT).toBe('No hint available right now.');
    expect(NOTICE_NEED_DOUBLE_TAP).toBe('Double tap to place a cookie.');
    expect(NOTICE_NEED_HOLD).toBe('Press and hold to place a cookie.');
    expect(SCENE_FALLBACK_TEXT).toBe(
      '3D view is unavailable. Showing the flat board.',
    );
  });
});

describe('cellLabel', () => {
  it('formats 1-based row, column, region name, and cell state', () => {
    const puzzle: Puzzle = {
      size: 5,
      regions: Array.from({ length: 25 }, (_, i) => (i === 14 ? 3 : 0)),
      solution: [0, 2, 4, 1, 3],
    };
    const cells: CellState[] = Array.from({ length: 25 }, () => 'empty');
    cells[0] = 'crumb';
    cells[1] = 'cookie';
    cells[2] = 'locked';

    expect(cellLabel(puzzle, cells, 14)).toBe(
      'row 3, column 5, region mint, empty',
    );
    expect(cellLabel(puzzle, cells, 0)).toBe(
      'row 1, column 1, region vanilla, crumb',
    );
    expect(cellLabel(puzzle, cells, 1)).toBe(
      'row 1, column 2, region vanilla, cookie',
    );
    expect(cellLabel(puzzle, cells, 2)).toBe(
      'row 1, column 3, region vanilla, locked crumb',
    );
    expect(cellLabel(puzzle, cells, 0, { conflict: false, hint: false })).toBe(
      'row 1, column 1, region vanilla, crumb',
    );
    expect(cellLabel(puzzle, cells, 0, { conflict: true, hint: false })).toBe(
      'row 1, column 1, region vanilla, crumb, conflict',
    );
    expect(cellLabel(puzzle, cells, 0, { conflict: false, hint: true })).toBe(
      'row 1, column 1, region vanilla, crumb, hint',
    );
    expect(cellLabel(puzzle, cells, 0, { conflict: true, hint: true })).toBe(
      'row 1, column 1, region vanilla, crumb, conflict, hint',
    );
  });
});

const AUTO_OFF: ActionSettings = {
  autoCrumbs: false,
  autoCrumbsRegion: false,
};

const AUTO_ON: ActionSettings = {
  autoCrumbs: true,
  autoCrumbsRegion: true,
};

function rowCol(cell: number, size: number): string {
  return `row ${Math.floor(cell / size) + 1}, column ${(cell % size) + 1}`;
}

describe('announcement', () => {
  it('announces single cookie placement and removal', () => {
    const start = easyGame();
    const sol = solutionCells(start.puzzle);
    const placed = placeCookie(start, sol[0], AUTO_OFF).state;
    expect(announcement(start, placed, null, null)).toBe(
      `Cookie placed, ${rowCol(sol[0], start.puzzle.size)}.`,
    );

    const removed = placeCookie(placed, sol[0], AUTO_OFF).state;
    expect(announcement(placed, removed, null, null)).toBe(
      `Cookie removed, ${rowCol(sol[0], start.puzzle.size)}.`,
    );
  });

  it('announces single crumb add/remove and multi-crumb paints', () => {
    const start = easyGame();
    const added = toggleCrumb(start, 0);
    expect(announcement(start, added, null, null)).toBe(
      'Crumb added, row 1, column 1.',
    );

    const removed = toggleCrumb(added, 0);
    expect(announcement(added, removed, null, null)).toBe(
      'Crumb removed, row 1, column 1.',
    );

    const painted = paintCrumbs(start, [0, 1, 2], true);
    expect(announcement(start, painted, null, null)).toBe('3 crumbs added.');

    const cleared = paintCrumbs(painted, [0, 1, 2], false);
    expect(announcement(painted, cleared, null, null)).toBe(
      '3 crumbs removed.',
    );
  });

  it('announces wrong cookie with singular or plural remaining lives', () => {
    const start = easyGame();
    const w0 = wrongCell(start.puzzle, 0);
    const w1 = wrongCell(start.puzzle, 1);

    const afterFirst = placeCookie(start, w0, AUTO_OFF).state;
    expect(announcement(start, afterFirst, null, null)).toBe(
      `Wrong cookie, ${rowCol(w0, start.puzzle.size)}. 2 lives left.`,
    );

    const afterSecond = placeCookie(afterFirst, w1, AUTO_OFF).state;
    expect(announcement(afterFirst, afterSecond, null, null)).toBe(
      `Wrong cookie, ${rowCol(w1, start.puzzle.size)}. 1 life left.`,
    );
  });

  it('announces cookie only when auto-crumbs are also added or undone', () => {
    const start = easyGame();
    const sol = solutionCells(start.puzzle);
    const placed = placeCookie(start, sol[0], AUTO_ON).state;
    const crumbCount = placed.cells.filter((c) => c === 'crumb').length;
    expect(crumbCount).toBeGreaterThan(0);

    expect(announcement(start, placed, null, null)).toBe(
      `Cookie placed, ${rowCol(sol[0], start.puzzle.size)}.`,
    );

    const undone = undo(placed);
    expect(announcement(placed, undone, null, null)).toBe(
      `Cookie removed, ${rowCol(sol[0], start.puzzle.size)}.`,
    );
  });

  it('announces multi-cookie count changes when more than one cookie changes', () => {
    const start = easyGame();
    const sol = solutionCells(start.puzzle);
    const twoAddedCells = start.cells.slice();
    twoAddedCells[sol[0]] = 'cookie';
    twoAddedCells[sol[1]] = 'cookie';
    const twoAdded: GameState = { ...start, cells: twoAddedCells };

    expect(announcement(start, twoAdded, null, null)).toBe('2 cookies placed.');
    expect(announcement(twoAdded, start, null, null)).toBe(
      '2 cookies removed.',
    );
  });

  it('announces a new hint by reference and returns null when the same hint repeats', () => {
    const start = easyGame();
    const hint = requestHint(start);
    expect(hint).not.toBeNull();
    if (hint === null) return;

    expect(announcement(start, start, null, hint)).toBe(
      `Hint: ${hintText(hint, start.puzzle.size)}`,
    );
    expect(announcement(start, start, hint, hint)).toBeNull();
    expect(announcement(start, start, hint, null)).toBeNull();
  });

  it('returns null for null prev, puzzle switches, non-playing states, retries, win/fail, and timer ticks', () => {
    const start = easyGame();
    const sol = solutionCells(start.puzzle);
    const hint = requestHint(start);

    expect(announcement(null, start, null, null)).toBeNull();

    const otherPuzzle = newGame(generatePuzzle('easy', 1));
    expect(announcement(start, otherPuzzle, null, null)).toBeNull();

    const pausedOrWonPrev: GameState = { ...start, status: 'won' };
    expect(announcement(pausedOrWonPrev, start, null, null)).toBeNull();

    const withMove = placeCookie(start, sol[0], AUTO_OFF).state;
    const retried = resetGame(withMove);
    expect(announcement(withMove, retried, null, null)).toBeNull();

    let nearWin = start;
    for (let i = 0; i < sol.length - 1; i++) {
      nearWin = placeCookie(nearWin, sol[i], AUTO_OFF).state;
    }
    const won = placeCookie(nearWin, sol[sol.length - 1], AUTO_OFF).state;
    expect(won.status).toBe('won');
    expect(announcement(nearWin, won, null, null)).toBeNull();

    const oneLife: GameState = { ...start, lives: 1 };
    const failed = placeCookie(
      oneLife,
      wrongCell(start.puzzle, 0),
      AUTO_OFF,
    ).state;
    expect(failed.status).toBe('failed');
    expect(announcement(oneLife, failed, null, null)).toBeNull();

    const ticked: GameState = { ...start, elapsedMs: 1000 };
    expect(announcement(start, ticked, hint, hint)).toBeNull();
  });
});
