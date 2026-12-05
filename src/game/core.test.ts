import { describe, expect, it } from 'vitest';
import {
  cookiesOf,
  crumbsOf,
  newGame,
  regionEdges,
  resetGame,
} from './core.ts';
import { DEFAULT_SETTINGS } from './settings.ts';
import { easyGame, solutionCells, wrongCell } from './testing.ts';
import { BASE_HINTS, START_LIVES, type CellState } from './types.ts';

describe('newGame', () => {
  it('initializes empty cells, default lives and hints, playing status, empty history, and retried false', () => {
    const state = easyGame();
    const total = state.puzzle.size * state.puzzle.size;

    expect(state.tier).toBe('easy');
    expect(state.level).toBe(0);
    expect(state.cells).toHaveLength(total);
    expect(state.cells.every((cell) => cell === 'empty')).toBe(true);
    expect(state.lives).toBe(START_LIVES);
    expect(state.lives).toBe(3);
    expect(state.hintsLeft).toBe(BASE_HINTS);
    expect(state.hintsLeft).toBe(3);
    expect(state.initialHints).toBe(3);
    expect(state.elapsedMs).toBe(0);
    expect(state.status).toBe('playing');
    expect(state.history).toEqual([]);
    expect(state.retried).toBe(false);
  });

  it('uses custom hints count for both hintsLeft and initialHints', () => {
    const state = easyGame(5);

    expect(state.hintsLeft).toBe(5);
    expect(state.initialHints).toBe(5);
  });

  it('creates an independent game state from a generated puzzle', () => {
    const base = easyGame();
    const fresh = newGame(
      {
        puzzle: base.puzzle,
        tier: 'easy',
        level: 2,
        seed: 1,
        attempts: 1,
        grade: {
          solved: true,
          hardest: 1,
          counts: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
          placed: [],
        },
      },
      4,
    );

    expect(fresh.level).toBe(2);
    expect(fresh.hintsLeft).toBe(4);
    expect(fresh.initialHints).toBe(4);
    expect(fresh.retried).toBe(false);
  });
});

describe('resetGame', () => {
  it('restores the same puzzle with empty cells, full lives, initial hints, zero elapsedMs, playing status, empty history, and retried true', () => {
    const initial = easyGame(5);
    const modifiedCells: CellState[] = [...initial.cells];
    modifiedCells[0] = 'cookie';
    modifiedCells[1] = 'crumb';
    modifiedCells[2] = 'locked';

    const dirty = {
      ...initial,
      cells: modifiedCells,
      lives: 1,
      hintsLeft: 2,
      elapsedMs: 42_000,
      status: 'failed' as const,
      history: [{ changes: [{ cell: 0, before: 'empty' as const }] }],
    };

    const reset = resetGame(dirty);

    expect(reset.puzzle).toBe(initial.puzzle);
    expect(reset.tier).toBe(initial.tier);
    expect(reset.level).toBe(initial.level);
    expect(reset.initialHints).toBe(5);
    expect(reset.hintsLeft).toBe(5);
    expect(reset.lives).toBe(START_LIVES);
    expect(reset.elapsedMs).toBe(0);
    expect(reset.status).toBe('playing');
    expect(reset.history).toEqual([]);
    expect(reset.retried).toBe(true);
    expect(reset.cells).toHaveLength(initial.cells.length);
    expect(reset.cells.every((cell) => cell === 'empty')).toBe(true);
  });
});

describe('cookiesOf and crumbsOf', () => {
  it('lists only cells matching each state in ascending order', () => {
    const base = easyGame();
    const cells: CellState[] = [...base.cells];
    cells[5] = 'cookie';
    cells[1] = 'cookie';
    cells[4] = 'crumb';
    cells[0] = 'crumb';
    cells[2] = 'locked';

    const state = { ...base, cells };

    expect(cookiesOf(state)).toEqual([1, 5]);
    expect(crumbsOf(state)).toEqual([0, 4]);
  });
});

describe('regionEdges', () => {
  const regions = [0, 0, 1, 0, 2, 1, 2, 2, 1];
  const size = 3;

  it('marks borders only where an in-bounds neighbor belongs to a different region', () => {
    expect(regionEdges(regions, size, 0)).toEqual({
      top: false,
      right: false,
      bottom: false,
      left: false,
    });

    expect(regionEdges(regions, size, 1)).toEqual({
      top: false,
      right: true,
      bottom: true,
      left: false,
    });

    expect(regionEdges(regions, size, 4)).toEqual({
      top: true,
      right: true,
      bottom: false,
      left: true,
    });
  });
});

describe('DEFAULT_SETTINGS', () => {
  it('matches default placement and assist preferences', () => {
    expect(DEFAULT_SETTINGS).toEqual({
      placementMode: 'both',
      autoCrumbs: true,
      autoCrumbsRegion: false,
      showConflicts: true,
      showTimer: true,
      colourblindPatterns: true,
      theme: 'system',
      graphicsQuality: 'high',
      sound: true,
      volume: 60,
      vibration: true,
    });
  });
});

describe('testing helpers', () => {
  it('returns solution cell indices and a non-solution cell in a row', () => {
    const { puzzle } = easyGame();
    const sol = solutionCells(puzzle);

    expect(sol).toHaveLength(puzzle.size);
    for (let row = 0; row < puzzle.size; row++) {
      expect(sol[row]).toBe(row * puzzle.size + puzzle.solution[row]);
      const wrong = wrongCell(puzzle, row);
      expect(Math.floor(wrong / puzzle.size)).toBe(row);
      expect(wrong).not.toBe(sol[row]);
    }
  });
});
