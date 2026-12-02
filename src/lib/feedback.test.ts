import { describe, expect, it } from 'vitest';
import {
  paintCrumbs,
  placeCookie,
  toggleCrumb,
  undo,
} from '../game/actions.ts';
import { resetGame } from '../game/core.ts';
import { applyHint, type Hint, requestHint } from '../game/hints.ts';
import { DEFAULT_SETTINGS } from '../game/settings.ts';
import { easyGame, solutionCells, wrongCell } from '../game/testing.ts';
import { feedbackKind } from './feedback.ts';

describe('feedbackKind', () => {
  it('returns null for initial mount, puzzle switches, retries, ticks, and non-playing prev', () => {
    const g1 = easyGame();
    const g2 = { ...easyGame(), level: g1.level + 1 };

    expect(feedbackKind(null, g1, null, null)).toBeNull();
    expect(feedbackKind(g1, g2, null, null)).toBeNull();
    expect(feedbackKind(g1, resetGame(g1), null, null)).toBeNull();
    expect(feedbackKind(g1, { ...g1, elapsedMs: 500 }, null, null)).toBeNull();

    const won = { ...g1, status: 'won' as const };
    expect(
      feedbackKind(won, { ...won, elapsedMs: 100 }, null, null),
    ).toBeNull();
  });

  it('returns wrong or fail when lives decrease', () => {
    const g = easyGame();
    const bad = wrongCell(g.puzzle, 0);
    const afterWrong = placeCookie(g, bad, DEFAULT_SETTINGS).state;
    expect(feedbackKind(g, afterWrong, null, null)).toBe('wrong');

    const oneLife = { ...g, lives: 1 };
    const afterFail = placeCookie(oneLife, bad, DEFAULT_SETTINGS).state;
    expect(afterFail.status).toBe('failed');
    expect(feedbackKind(oneLife, afterFail, null, null)).toBe('fail');
  });

  it('returns cookie, erase, crumb, undo, and win for board changes', () => {
    const g = easyGame();
    const sol = solutionCells(g.puzzle);

    const withCookie = placeCookie(g, sol[0], DEFAULT_SETTINGS).state;
    expect(feedbackKind(g, withCookie, null, null)).toBe('cookie');

    const removedCookie = placeCookie(
      withCookie,
      sol[0],
      DEFAULT_SETTINGS,
    ).state;
    expect(feedbackKind(withCookie, removedCookie, null, null)).toBe('erase');

    const withCrumb = toggleCrumb(g, sol[1]);
    expect(feedbackKind(g, withCrumb, null, null)).toBe('crumb');

    const removedCrumb = toggleCrumb(withCrumb, sol[1]);
    expect(feedbackKind(withCrumb, removedCrumb, null, null)).toBe('erase');

    const painted = paintCrumbs(g, [sol[1], sol[2]], true);
    expect(feedbackKind(g, painted, null, null)).toBe('crumb');

    const undone = undo(withCookie);
    expect(feedbackKind(withCookie, undone, null, null)).toBe('undo');

    let nearWin = g;
    for (let i = 0; i < sol.length - 1; i++) {
      nearWin = placeCookie(nearWin, sol[i], DEFAULT_SETTINGS).state;
    }
    const won = placeCookie(
      nearWin,
      sol[sol.length - 1],
      DEFAULT_SETTINGS,
    ).state;
    expect(won.status).toBe('won');
    expect(feedbackKind(nearWin, won, null, null)).toBe('win');
  });

  it('returns hint on new hint and handles applyHint and closeHint', () => {
    const g = easyGame();
    const hint = requestHint(g);
    expect(hint).not.toBeNull();
    if (hint === null) return;

    expect(feedbackKind(g, g, null, hint)).toBe('hint');
    expect(feedbackKind(g, g, hint, hint)).toBeNull();
    expect(feedbackKind(g, g, hint, null)).toBeNull();

    const applied = applyHint(g, hint, DEFAULT_SETTINGS);
    expect(feedbackKind(g, applied, hint, null)).toBe('cookie');

    const wrongCrumbHint: Hint = {
      kind: 'wrong-crumbs',
      cells: [0],
    };
    const withCrumb = toggleCrumb(g, 0);
    const cleared = applyHint(withCrumb, wrongCrumbHint, DEFAULT_SETTINGS);
    expect(feedbackKind(withCrumb, cleared, wrongCrumbHint, null)).toBe(
      'erase',
    );

    const emptyOther = [0, 1, 2, 3].find((c) => g.cells[c] === 'empty') ?? 1;
    const elimHint: Hint = {
      kind: 'step',
      cells: [emptyOther],
      step: {
        level: 1,
        technique: 'adjacent-block',
        place: null,
        eliminate: [emptyOther],
        regions: [],
        lines: [],
      },
    };
    const elimNext = applyHint(g, elimHint, DEFAULT_SETTINGS);
    expect(feedbackKind(g, elimNext, elimHint, null)).toBe('crumb');

    const sol = solutionCells(g.puzzle);
    let nearWin = g;
    for (let i = 0; i < sol.length - 1; i++) {
      nearWin = placeCookie(nearWin, sol[i], DEFAULT_SETTINGS).state;
    }
    const winHint: Hint = {
      kind: 'step',
      cells: [sol[sol.length - 1]],
      step: {
        level: 1,
        technique: 'single-in-region',
        place: sol[sol.length - 1],
        eliminate: [],
        regions: [],
        lines: [],
      },
    };
    const wonByHint = applyHint(nearWin, winHint, DEFAULT_SETTINGS);
    expect(wonByHint.status).toBe('won');
    expect(feedbackKind(nearWin, wonByHint, winHint, null)).toBe('win');
  });
});
