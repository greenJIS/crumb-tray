import { describe, expect, it } from 'vitest';
import {
  isAdjacent,
  isCorrectCookie,
  isSolved,
  validatePuzzleShape,
  violations,
} from './rules.ts';
import type { Layout, Puzzle } from './types.ts';

// 5x5 layout with 5 connected regions and solution [0, 2, 4, 1, 3]
// (solution cells: 0, 7, 14, 16, 23)
// prettier-ignore
const LAYOUT_5X5: Layout = {
  size: 5,
  regions: [
    0, 0, 0, 1, 2,
    0, 3, 1, 1, 2,
    3, 3, 1, 2, 2,
    3, 3, 4, 4, 2,
    3, 4, 4, 4, 4,
  ],
};

const PUZZLE_5X5: Puzzle = {
  ...LAYOUT_5X5,
  solution: [0, 2, 4, 1, 3],
};

const SOLUTION_CELLS = [0, 7, 14, 16, 23];

describe('isAdjacent', () => {
  it('returns true for orthogonal and diagonal neighbours', () => {
    expect(isAdjacent(6, 1, 5)).toBe(true);
    expect(isAdjacent(6, 7, 5)).toBe(true);
    expect(isAdjacent(6, 0, 5)).toBe(true);
    expect(isAdjacent(6, 12, 5)).toBe(true);
  });

  it('returns false for the same cell', () => {
    expect(isAdjacent(6, 6, 5)).toBe(false);
  });

  it('returns false for cells in different rows two apart', () => {
    expect(isAdjacent(0, 10, 5)).toBe(false);
    expect(isAdjacent(2, 12, 5)).toBe(false);
  });

  it('returns false across row wrap (cell 4 and cell 5 on a 5-wide grid)', () => {
    expect(isAdjacent(4, 5, 5)).toBe(false);
    expect(isAdjacent(5, 4, 5)).toBe(false);
  });

  it('returns false for out-of-range cells', () => {
    expect(isAdjacent(-1, 0, 5)).toBe(false);
    expect(isAdjacent(24, 25, 5)).toBe(false);
  });
});

describe('isCorrectCookie', () => {
  it('returns true for each solution cell and false for every other cell of the 5x5 layout', () => {
    const solutionSet = new Set(SOLUTION_CELLS);
    for (let cell = 0; cell < 25; cell++) {
      expect(isCorrectCookie(PUZZLE_5X5, cell)).toBe(solutionSet.has(cell));
    }
  });

  it('returns false for out-of-range cells', () => {
    expect(isCorrectCookie(PUZZLE_5X5, -1)).toBe(false);
    expect(isCorrectCookie(PUZZLE_5X5, 25)).toBe(false);
    expect(isCorrectCookie(PUZZLE_5X5, 100)).toBe(false);
  });
});

describe('violations', () => {
  it('reports row violation for two cookies in the same row', () => {
    expect(violations(LAYOUT_5X5, [0, 3])).toEqual([
      { kind: 'row', cells: [0, 3] },
    ]);
  });

  it('reports column violation for two cookies in the same column', () => {
    expect(violations(LAYOUT_5X5, [0, 15])).toEqual([
      { kind: 'column', cells: [0, 15] },
    ]);
  });

  it('reports region violation for two cookies in the same region', () => {
    expect(violations(LAYOUT_5X5, [6, 20])).toEqual([
      { kind: 'region', cells: [6, 20] },
    ]);
  });

  it('reports touching violation for diagonal neighbours in different regions', () => {
    expect(violations(LAYOUT_5X5, [0, 6])).toEqual([
      { kind: 'touching', cells: [0, 6] },
    ]);
  });

  it('treats a duplicate cell as a single row violation of the cell with itself', () => {
    expect(violations(LAYOUT_5X5, [0, 0])).toEqual([
      { kind: 'row', cells: [0, 0] },
    ]);
  });

  it('ignores out-of-range indexes and handles 40 cookies without throwing', () => {
    expect(violations(LAYOUT_5X5, [-1, 25, 0, 7])).toEqual([]);

    const fortyCookies = Array.from({ length: 40 }, (_, i) => i % 25);
    const result = violations(LAYOUT_5X5, fortyCookies);
    expect(result.length).toBeGreaterThan(0);
  });
});

describe('isSolved', () => {
  it('returns true for the full valid solution', () => {
    expect(isSolved(LAYOUT_5X5, SOLUTION_CELLS)).toBe(true);
  });

  it('returns false for 4 cookies', () => {
    expect(isSolved(LAYOUT_5X5, SOLUTION_CELLS.slice(0, 4))).toBe(false);
  });

  it('returns false when 5 cookies have a violation or out-of-range index', () => {
    expect(isSolved(LAYOUT_5X5, [0, 7, 14, 16, 22])).toBe(false);
    expect(isSolved(LAYOUT_5X5, [0, 7, 14, 16, 25])).toBe(false);
  });
});

describe('validatePuzzleShape', () => {
  it('returns null for a valid puzzle', () => {
    expect(validatePuzzleShape(PUZZLE_5X5)).toBeNull();
  });

  it('returns a message for wrong regions.length', () => {
    const msg = validatePuzzleShape({
      ...PUZZLE_5X5,
      regions: LAYOUT_5X5.regions.slice(0, 24),
    });
    expect(typeof msg).toBe('string');
    expect(msg).not.toContain('\n');
  });

  it('returns a message for a region id >= size', () => {
    const regions = [...LAYOUT_5X5.regions];
    regions[24] = 5;
    const msg = validatePuzzleShape({ ...PUZZLE_5X5, regions });
    expect(typeof msg).toBe('string');
    expect(msg).not.toContain('\n');
  });

  it('returns a message for a missing region', () => {
    // Replace all region 4 cells with region 3 (stays connected) -> region 4 is missing
    const regions = LAYOUT_5X5.regions.map((r) => (r === 4 ? 3 : r));
    const msg = validatePuzzleShape({ ...PUZZLE_5X5, regions });
    expect(typeof msg).toBe('string');
    expect(msg).not.toContain('\n');
  });

  it('returns a message for a disconnected region', () => {
    // Reassign bridge cell (0,1) to region 1 so (0,2) is isolated from (0,0) and (1,0)
    const regions = [...LAYOUT_5X5.regions];
    regions[1] = 1;
    const msg = validatePuzzleShape({ ...PUZZLE_5X5, regions });
    expect(typeof msg).toBe('string');
    expect(msg).not.toContain('\n');
  });

  it('returns a message for a solution of the wrong length', () => {
    const msg = validatePuzzleShape({
      ...PUZZLE_5X5,
      solution: [0, 2, 4, 1],
    });
    expect(typeof msg).toBe('string');
    expect(msg).not.toContain('\n');
  });

  it('returns a message for a solution column outside 0..size-1', () => {
    const msg = validatePuzzleShape({
      ...PUZZLE_5X5,
      solution: [0, 2, 4, 1, 5],
    });
    expect(typeof msg).toBe('string');
    expect(msg).not.toContain('\n');
  });

  it('returns a message for a solution that breaks the cookie rules', () => {
    const msg = validatePuzzleShape({
      ...PUZZLE_5X5,
      solution: [0, 1, 4, 2, 3],
    });
    expect(typeof msg).toBe('string');
    expect(msg).not.toContain('\n');
  });
});
