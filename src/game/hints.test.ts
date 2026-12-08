import { describe, expect, it } from 'vitest';
import { gradePuzzle, type Puzzle, type Step } from '../engine/index.ts';
import { paintCrumbs, placeCookie, toggleCrumb } from './actions.ts';
import { cookiesOf, crumbsOf, newGame } from './core.ts';
import { applyHint, type Hint, requestHint } from './hints.ts';
import { DEFAULT_SETTINGS, type ActionSettings } from './settings.ts';
import { easyGame, solutionCells } from './testing.ts';
import type { GameState } from './types.ts';

const AUTO_OFF: ActionSettings = {
  autoCrumbs: false,
  autoCrumbsRegion: false,
};

function level2Game(hints?: number): GameState {
  // 5x5 layout with no level 1 step initially; level 2 adjacent-block eliminates cell 2.
  const puzzle: Puzzle = {
    size: 5,
    // prettier-ignore
    regions: [
      0, 0, 0, 2, 2,
      0, 1, 1, 2, 2,
      3, 3, 1, 4, 2,
      3, 3, 4, 4, 4,
      3, 3, 4, 4, 4,
    ],
    solution: [0, 2, 4, 1, 3],
  };
  return newGame(
    {
      puzzle,
      tier: 'medium',
      level: 0,
      seed: 0,
      attempts: 1,
      grade: gradePuzzle(puzzle),
    },
    hints,
  );
}

describe('requestHint', () => {
  it('returns a step hint with non-empty cells on a fresh easyGame and costs nothing', () => {
    const state = easyGame();
    const hint = requestHint(state);

    expect(hint).not.toBeNull();
    expect(hint?.kind).toBe('step');
    if (hint?.kind === 'step') {
      expect(hint.cells.length).toBeGreaterThan(0);
      if (hint.step.place !== null) {
        expect(hint.cells).toEqual([hint.step.place]);
      }
    }
    expect(state.hintsLeft).toBe(3);
    expect(state.history).toEqual([]);
  });

  it('prioritizes wrong-crumbs over an available step', () => {
    const start = easyGame();
    const sol = solutionCells(start.puzzle);
    const crumbed = toggleCrumb(start, sol[0]);

    const hint = requestHint(crumbed);
    expect(hint?.kind).toBe('wrong-crumbs');
    if (hint?.kind === 'wrong-crumbs') {
      expect(hint.cells).toContain(sol[0]);
    }
  });

  it('returns null when the game is won', () => {
    let state = easyGame();
    for (const cell of solutionCells(state.puzzle)) {
      state = placeCookie(state, cell, AUTO_OFF).state;
    }
    expect(state.status).toBe('won');
    expect(requestHint(state)).toBeNull();
  });

  it('skips an elimination step whose cells are all non-empty and falls back to region', () => {
    const start = level2Game();

    const first = requestHint(start);
    expect(first?.kind).toBe('step');
    if (first?.kind !== 'step') return;
    expect(first.step.level).toBe(2);
    expect(first.step.place).toBeNull();
    expect(first.step.eliminate.length).toBeGreaterThan(0);

    const crumbed = paintCrumbs(start, first.step.eliminate, true);
    const fallback = requestHint(crumbed);
    expect(fallback?.kind).toBe('region');
    if (fallback?.kind === 'region') {
      expect(fallback.cells.length).toBeGreaterThan(0);
      for (const cell of fallback.cells) {
        expect(crumbed.puzzle.regions[cell]).toBe(fallback.region);
        expect(crumbed.cells[cell]).toBe('empty');
      }
    }
  });
});

describe('applyHint', () => {
  it('places the cookie, drops hintsLeft to 2, and adds one history entry for a place step', () => {
    const start = easyGame();
    const hint = requestHint(start);
    expect(hint?.kind).toBe('step');
    if (hint?.kind !== 'step' || hint.step.place === null) {
      throw new Error('Expected a placement step hint');
    }

    const next = applyHint(start, hint, DEFAULT_SETTINGS);
    expect(next.cells[hint.step.place]).toBe('cookie');
    expect(next.hintsLeft).toBe(2);
    expect(next.history).toHaveLength(1);
  });

  it('clears wrong crumbs and charges 1 hint', () => {
    const start = easyGame();
    const sol = solutionCells(start.puzzle);
    const crumbed = paintCrumbs(start, [sol[0], sol[1]], true);
    const hint = requestHint(crumbed);
    expect(hint?.kind).toBe('wrong-crumbs');
    if (!hint) return;

    const next = applyHint(crumbed, hint, DEFAULT_SETTINGS);
    expect(crumbsOf(next)).toEqual([]);
    expect(next.hintsLeft).toBe(2);
    expect(next.history).toHaveLength(crumbed.history.length + 1);
  });

  it('crumbs eliminate cells for a hand-built step and charges nothing on repeat', () => {
    const start = easyGame();
    const step: Step = {
      level: 2,
      technique: 'region-in-line',
      place: null,
      eliminate: [0, 1],
      regions: [0],
      lines: ['row:0'],
    };
    const hint: Hint = { kind: 'step', step, cells: step.eliminate };

    const once = applyHint(start, hint, AUTO_OFF);
    expect(once.cells[0]).toBe('crumb');
    expect(once.cells[1]).toBe('crumb');
    expect(once.hintsLeft).toBe(2);
    expect(once.history).toHaveLength(1);

    const twice = applyHint(once, hint, AUTO_OFF);
    expect(twice).toBe(once);
    expect(twice.hintsLeft).toBe(2);
  });

  it('returns null when hintsLeft is 0 and applyHint charges nothing for 0 hints or region hint', () => {
    const start = easyGame();
    const availableStep = requestHint(start);
    expect(availableStep?.kind).toBe('step');

    const zeroHints = easyGame(0);
    expect(requestHint(zeroHints)).toBeNull();
    if (availableStep) {
      expect(applyHint(zeroHints, availableStep, DEFAULT_SETTINGS)).toBe(
        zeroHints,
      );
    }

    const regionHint: Hint = { kind: 'region', region: 0, cells: [0, 1] };
    expect(applyHint(start, regionHint, DEFAULT_SETTINGS)).toBe(start);
    expect(start.hintsLeft).toBe(3);
  });

  it('solves easyGame(99) to won by looping requestHint -> applyHint', () => {
    let state = easyGame(99);
    for (let i = 0; i < 200 && state.status === 'playing'; i++) {
      const hint = requestHint(state);
      expect(hint).not.toBeNull();
      if (!hint) break;
      state = applyHint(state, hint, DEFAULT_SETTINGS);
    }
    expect(state.status).toBe('won');
    expect(cookiesOf(state).length).toBe(state.puzzle.size);
  });

  it('solves a hand-built level 2 layout to won, placing the solution cookie when only a region hint is left', () => {
    let state = level2Game(99);
    for (let i = 0; i < 200 && state.status === 'playing'; i++) {
      const hint = requestHint(state);
      expect(hint).not.toBeNull();
      if (!hint) break;
      if (hint.kind === 'region') {
        const target = solutionCells(state.puzzle).find(
          (cell) => state.puzzle.regions[cell] === hint.region,
        );
        expect(target).toBeDefined();
        if (target === undefined) break;
        state = placeCookie(state, target, DEFAULT_SETTINGS).state;
      } else {
        state = applyHint(state, hint, DEFAULT_SETTINGS);
      }
    }
    expect(state.status).toBe('won');
    expect(cookiesOf(state).length).toBe(state.puzzle.size);
  });

  it('returns a level 2 step, crumbs on apply, and falls back to region on a hand-built level 2 layout', () => {
    let state = level2Game();

    const first = requestHint(state);
    expect(first?.kind).toBe('step');
    if (first?.kind !== 'step') return;
    expect(first.step.level).toBe(2);
    expect(first.step.place).toBeNull();

    state = applyHint(state, first, DEFAULT_SETTINGS);
    expect(state.hintsLeft).toBe(2);
    for (const cell of first.cells) {
      expect(state.cells[cell]).toBe('crumb');
    }

    const second = requestHint(state);
    expect(second?.kind).toBe('region');
  });
});
