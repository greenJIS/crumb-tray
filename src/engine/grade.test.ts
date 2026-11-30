import { describe, expect, it } from 'vitest';
import { type Grade, gradePuzzle, matchesTier } from './grade.ts';
import { countSolutions, solve } from './solver.ts';
import type { Layout, TechniqueLevel } from './types.ts';

// 6x6 layout solvable with level 1 singles only; unique solution [1, 3, 5, 0, 2, 4].
// prettier-ignore
const EASY_6X6: Layout = {
  size: 6,
  regions: [
    3, 0, 1, 1, 2, 2,
    3, 3, 4, 1, 5, 2,
    3, 3, 4, 5, 5, 2,
    3, 3, 4, 5, 5, 5,
    5, 5, 4, 5, 5, 5,
    5, 5, 5, 5, 5, 5,
  ],
};

// 6x6 layout requiring a level 2 step (region-in-line) then singles; unique solution [0, 2, 4, 1, 3, 5].
// prettier-ignore
const MEDIUM_6X6: Layout = {
  size: 6,
  regions: [
    0, 0, 1, 2, 2, 4,
    3, 3, 1, 5, 2, 4,
    5, 3, 5, 5, 2, 4,
    5, 3, 5, 4, 4, 4,
    5, 5, 5, 4, 5, 5,
    5, 5, 5, 5, 5, 5,
  ],
};

// 6x6 layout requiring a level 3 subset-2 step before level 1-2 deductions finish;
// unique solution [3, 5, 2, 0, 4, 1].
// prettier-ignore
const HARD_6X6: Layout = {
  size: 6,
  regions: [
    0, 0, 0, 0, 1, 1,
    0, 0, 2, 0, 0, 1,
    2, 2, 2, 0, 1, 1,
    3, 2, 2, 0, 1, 1,
    3, 5, 5, 4, 4, 1,
    3, 5, 5, 4, 4, 4,
  ],
};

// 6x6 layout with connected regions and no valid placement (rows 0 and 1 form a single region).
// prettier-ignore
const UNSOLVABLE_6X6: Layout = {
  size: 6,
  regions: [
    0, 0, 0, 0, 0, 0,
    0, 0, 0, 0, 0, 0,
    1, 1, 1, 1, 1, 1,
    2, 2, 2, 2, 2, 2,
    3, 3, 3, 3, 3, 3,
    4, 4, 5, 5, 5, 5,
  ],
};

function makeGrade(
  hardest: TechniqueLevel | 0,
  overrides: Partial<Grade> = {},
): Grade {
  return {
    solved: true,
    hardest,
    counts: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
    placed: [],
    ...overrides,
  };
}

describe('gradePuzzle', () => {
  it.each([
    { name: 'easy (singles only)', layout: EASY_6X6, expectedHardest: 1 },
    { name: 'medium (level 2)', layout: MEDIUM_6X6, expectedHardest: 2 },
    { name: 'hard (subset-2)', layout: HARD_6X6, expectedHardest: 3 },
  ] as const)(
    'solves $name 6x6 layout with expected hardest and matching solution',
    ({ layout, expectedHardest }) => {
      expect(countSolutions(layout, 2)).toBe(1);
      const grade = gradePuzzle(layout);
      const solutionCols = solve(layout);

      expect(solutionCols).not.toBeNull();
      if (solutionCols === null) return;

      const expectedCells = solutionCols.map(
        (col, row) => row * layout.size + col,
      );

      expect(grade.solved).toBe(true);
      expect(grade.hardest).toBe(expectedHardest);
      expect(grade.counts[expectedHardest]).toBeGreaterThanOrEqual(1);
      expect(grade.placed).toEqual(expectedCells);
    },
  );

  it('returns solved: false for an unsolvable 6x6 layout', () => {
    expect(solve(UNSOLVABLE_6X6)).toBeNull();

    const grade = gradePuzzle(UNSOLVABLE_6X6);
    expect(grade.solved).toBe(false);
  });

  it('returns solved: false and hardest: 0 for a malformed empty layout', () => {
    const grade = gradePuzzle({ size: 0, regions: [] });
    expect(grade).toEqual({
      solved: false,
      hardest: 0,
      counts: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
      placed: [],
    });
  });
});

describe('matchesTier', () => {
  it('matches each tier only when solved and hardest equals its technique level', () => {
    expect(matchesTier(makeGrade(1), 'easy')).toBe(true);
    expect(matchesTier(makeGrade(2), 'easy')).toBe(false);
    expect(matchesTier(makeGrade(0), 'easy')).toBe(false);
    expect(matchesTier(makeGrade(1, { solved: false }), 'easy')).toBe(false);

    expect(matchesTier(makeGrade(2), 'medium')).toBe(true);
    expect(matchesTier(makeGrade(1), 'medium')).toBe(false);
    expect(matchesTier(makeGrade(3), 'medium')).toBe(false);

    expect(matchesTier(makeGrade(3), 'hard')).toBe(true);
    expect(matchesTier(makeGrade(2), 'hard')).toBe(false);
    expect(matchesTier(makeGrade(4), 'hard')).toBe(false);

    expect(matchesTier(makeGrade(4), 'expert')).toBe(true);
    expect(matchesTier(makeGrade(3), 'expert')).toBe(false);
    expect(matchesTier(makeGrade(5), 'expert')).toBe(false);
  });

  it('requires counts[5] <= 2 for master tier', () => {
    expect(
      matchesTier(
        makeGrade(5, { counts: { 1: 4, 2: 2, 3: 1, 4: 0, 5: 1 } }),
        'master',
      ),
    ).toBe(true);
    expect(
      matchesTier(
        makeGrade(5, { counts: { 1: 4, 2: 2, 3: 1, 4: 0, 5: 2 } }),
        'master',
      ),
    ).toBe(true);
    expect(
      matchesTier(
        makeGrade(5, { counts: { 1: 4, 2: 2, 3: 1, 4: 0, 5: 3 } }),
        'master',
      ),
    ).toBe(false);
    expect(matchesTier(makeGrade(4), 'master')).toBe(false);
    expect(
      matchesTier(
        makeGrade(5, {
          solved: false,
          counts: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 1 },
        }),
        'master',
      ),
    ).toBe(false);
  });
});
