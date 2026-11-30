import { describe, expect, it } from 'vitest';
import { findHint, findWrongCrumbs, mostConstrainedRegion } from './hint.ts';
import type { Step } from './techniques/index.ts';
import type { Layout, Puzzle } from './types.ts';

// Task 2 5x5 layout with 5 connected regions and unique solution [0, 2, 4, 1, 3]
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

// Level-1-opening 5x5 layout from level1.test.ts, same solution [0, 2, 4, 1, 3]
// prettier-ignore
const LEVEL1_PUZZLE_5X5: Puzzle = {
  size: 5,
  regions: [
    0, 1, 2, 2, 2,
    1, 1, 1, 4, 2,
    3, 3, 4, 4, 2,
    3, 3, 3, 4, 4,
    3, 4, 4, 4, 4,
  ],
  solution: [0, 2, 4, 1, 3],
};

function expectConsistentWithSolution(step: Step, puzzle: Puzzle): void {
  const solutionSet = new Set(
    puzzle.solution.map((col, row) => row * puzzle.size + col),
  );
  if (step.place !== null) {
    const row = Math.floor(step.place / puzzle.size);
    expect(step.place).toBe(row * puzzle.size + puzzle.solution[row]);
  } else {
    expect(step.eliminate.length).toBeGreaterThan(0);
    for (const cell of step.eliminate) {
      expect(solutionSet.has(cell)).toBe(false);
    }
  }
}

describe('findHint', () => {
  it('returns a level 1 step consistent with the solution on a level-1 opening 5x5 layout and changes after placing a cookie', () => {
    const first = findHint(LEVEL1_PUZZLE_5X5, []);
    expect(first).not.toBeNull();
    if (first === null) return;

    expect(first.level).toBe(1);
    expect(first.place).toBe(0);
    expectConsistentWithSolution(first, LEVEL1_PUZZLE_5X5);

    const next = findHint(LEVEL1_PUZZLE_5X5, [0]);
    expect(next).not.toBeNull();
    if (next === null) return;

    expect(next).not.toEqual(first);
    expectConsistentWithSolution(next, LEVEL1_PUZZLE_5X5);
  });

  it('returns a valid step consistent with the solution on the Task 2 5x5 layout and changes after placing a correct cookie', () => {
    const first = findHint(LAYOUT_5X5, []);
    expect(first).not.toBeNull();
    if (first === null) return;

    expectConsistentWithSolution(first, PUZZLE_5X5);

    const next = findHint(LAYOUT_5X5, [0]);
    expect(next).not.toBeNull();
    if (next === null) return;

    expect(next).not.toEqual(first);
    expectConsistentWithSolution(next, PUZZLE_5X5);
  });

  it('returns null for the full solution', () => {
    expect(findHint(LAYOUT_5X5, SOLUTION_CELLS)).toBeNull();
  });

  it('returns null when no technique applies', () => {
    // 5x5 layout where each row is its own region: symmetric, multiple solutions, no level 1-5 step applies
    // prettier-ignore
    const symmetric5x5: Layout = {
      size: 5,
      regions: [
        0, 0, 0, 0, 0,
        1, 1, 1, 1, 1,
        2, 2, 2, 2, 2,
        3, 3, 3, 3, 3,
        4, 4, 4, 4, 4,
      ],
    };
    expect(findHint(symmetric5x5, [])).toBeNull();
  });

  it('returns null without throwing for duplicates, out-of-range, 40 cookies, and rule violations', () => {
    const fortyCookies = Array.from({ length: 40 }, (_, i) => i % 25);

    expect(findHint(LAYOUT_5X5, [0, 0])).toBeNull();
    expect(findHint(LAYOUT_5X5, [-1])).toBeNull();
    expect(findHint(LAYOUT_5X5, [25])).toBeNull();
    expect(findHint(LAYOUT_5X5, [0, 999])).toBeNull();
    expect(findHint(LAYOUT_5X5, [1.5])).toBeNull();
    expect(findHint(LAYOUT_5X5, [Number.NaN])).toBeNull();
    expect(findHint(LAYOUT_5X5, fortyCookies)).toBeNull();
    expect(findHint(LAYOUT_5X5, [0, 6])).toBeNull();
    expect(findHint(LAYOUT_5X5, [0, 3])).toBeNull();
    expect(findHint(LAYOUT_5X5, [0, 15])).toBeNull();
    expect(findHint(LAYOUT_5X5, [6, 20])).toBeNull();
  });

  it('returns null without throwing for malformed layouts', () => {
    expect(findHint({ size: 0, regions: [] }, [])).toBeNull();
    expect(findHint({ size: 5, regions: [0, 1] }, [])).toBeNull();
    expect(findHint({ size: 2, regions: [0, 1, 0, 2] }, [])).toBeNull();
  });
});

describe('mostConstrainedRegion', () => {
  it('returns the region id with fewest open cells among unplaced regions, lowest id on ties', () => {
    // On empty LAYOUT_5X5: regions 0 and 1 tie with 4 open cells -> lowest id 0
    expect(mostConstrainedRegion(LAYOUT_5X5, [])).toBe(0);

    // After placing at cell 0 (region 0):
    // region 1 -> 3 open, region 2 -> 4 open, region 3 -> 2 open (cells 11, 16), region 4 -> 6 open
    expect(mostConstrainedRegion(LAYOUT_5X5, [0])).toBe(3);

    // After placing at [0, 7] (regions 0 and 1):
    // region 2 -> 2 open (14, 19), region 3 -> 1 open (16), region 4 -> 4 open
    expect(mostConstrainedRegion(LAYOUT_5X5, [0, 7])).toBe(3);
  });

  it('breaks ties by lowest region id when non-zero regions tie', () => {
    // prettier-ignore
    const fourByFour: Layout = {
      size: 4,
      regions: [
        0, 0, 0, 0,
        1, 1, 2, 2,
        1, 3, 3, 2,
        3, 3, 3, 3,
      ],
    };
    // Empty fourByFour: region 1 (cells 4,5,8) and region 2 (cells 6,7,11) tie at 3 open -> returns 1
    expect(mostConstrainedRegion(fourByFour, [])).toBe(1);
    // Placed at cell 12 (region 3): region 0 has 3 open, region 1 has 1 open (cell 5), region 2 has 3 open
    expect(mostConstrainedRegion(fourByFour, [12])).toBe(1);
  });

  it('returns a region with 0 open cells cleanly when placed cookies force a contradiction without direct violations', () => {
    // Placing at cell 2 (row 0, col 2, region 0) eliminates all cells of region 1 (3, 7, 8, 12)
    expect(mostConstrainedRegion(LAYOUT_5X5, [2])).toBe(1);
  });

  it('returns null for touching cookies, invalid cookies, invalid layouts, and complete boards', () => {
    expect(mostConstrainedRegion(LAYOUT_5X5, [0, 6])).toBeNull();
    expect(mostConstrainedRegion(LAYOUT_5X5, [0, 0])).toBeNull();
    expect(mostConstrainedRegion(LAYOUT_5X5, [-1])).toBeNull();
    expect(mostConstrainedRegion(LAYOUT_5X5, [25])).toBeNull();
    expect(
      mostConstrainedRegion(
        LAYOUT_5X5,
        Array.from({ length: 40 }, (_, i) => i % 25),
      ),
    ).toBeNull();
    expect(mostConstrainedRegion(LAYOUT_5X5, SOLUTION_CELLS)).toBeNull();
    expect(mostConstrainedRegion({ size: 0, regions: [] }, [])).toBeNull();
  });
});

describe('findWrongCrumbs', () => {
  it('returns only crumbs on solution cells in the order given', () => {
    expect(findWrongCrumbs(PUZZLE_5X5, [23, 1, 7, 2, 0, 12, 16, 14])).toEqual([
      23, 7, 0, 16, 14,
    ]);
    expect(findWrongCrumbs(PUZZLE_5X5, [1, 2, 3, 4, 5])).toEqual([]);
  });

  it('ignores -1, 999, non-integers, and duplicate cells (keeping first occurrence)', () => {
    expect(
      findWrongCrumbs(PUZZLE_5X5, [
        -1,
        999,
        25,
        1.5,
        Number.NaN,
        14,
        7,
        14,
        0,
        7,
      ]),
    ).toEqual([14, 7, 0]);
  });

  it('guards invalid puzzle shapes safely without throwing', () => {
    expect(
      findWrongCrumbs({ size: 0, regions: [], solution: [] }, [0, 1]),
    ).toEqual([]);
    expect(
      findWrongCrumbs({ ...PUZZLE_5X5, regions: [0, 1, 2] }, [0, 7]),
    ).toEqual([]);
    expect(
      findWrongCrumbs({ ...PUZZLE_5X5, solution: [0, 2] }, [0, 7]),
    ).toEqual([]);
    expect(
      findWrongCrumbs({ ...PUZZLE_5X5, solution: [0, 2, 5, 1, 3] }, [0, 7]),
    ).toEqual([]);
  });
});
