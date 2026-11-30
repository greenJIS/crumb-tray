import { describe, expect, it } from 'vitest';
import { createRng } from './prng.ts';
import { isSolved } from './rules.ts';
import { countSolutions, solve } from './solver.ts';
import type { Layout } from './types.ts';

function enumeratePermutations(size: number): number[][] {
  const result: number[][] = [];
  const used = new Array<boolean>(size).fill(false);
  const current = new Array<number>(size);

  function backtrack(row: number): void {
    if (row === size) {
      result.push(current.slice());
      return;
    }
    for (let col = 0; col < size; col++) {
      if (used[col]) continue;
      used[col] = true;
      current[row] = col;
      backtrack(row + 1);
      used[col] = false;
    }
  }

  backtrack(0);
  return result;
}

const PERMS_6 = enumeratePermutations(6);

function oracleCount6(layout: Layout): number {
  let count = 0;
  for (const cols of PERMS_6) {
    const cookies = cols.map((col, row) => row * 6 + col);
    if (isSolved(layout, cookies)) {
      count++;
    }
  }
  return count;
}

describe('solver', () => {
  it('matches an independent permutation oracle across 200 seeded random 6x6 layouts', () => {
    const rng = createRng(0x5eed600d);

    for (let i = 0; i < 200; i++) {
      const regions = Array.from({ length: 36 }, () => rng.int(6));
      const layout: Layout = { size: 6, regions };

      const expected = oracleCount6(layout);
      const actual = countSolutions(layout, 1000);
      expect(actual).toBe(expected);

      const solution = solve(layout);
      if (expected === 0) {
        expect(solution).toBeNull();
      } else {
        expect(solution).not.toBeNull();
        if (solution !== null) {
          expect(solution).toHaveLength(6);
          const cookies = solution.map((col, row) => row * 6 + col);
          expect(isSolved(layout, cookies)).toBe(true);
        }
      }
    }
  });

  it('stops counting at limit when more solutions exist', () => {
    // 5x5 layout with 3 solutions: [0,2,4,1,3], [0,3,1,4,2], [1,3,0,4,2]
    // prettier-ignore
    const layoutThreeSolutions: Layout = {
      size: 5,
      regions: [
        0, 0, 0, 0, 0,
        0, 0, 1, 1, 0,
        2, 2, 2, 2, 2,
        3, 3, 3, 3, 3,
        3, 3, 4, 4, 3,
      ],
    };

    expect(countSolutions(layoutThreeSolutions, 10)).toBe(3);
    expect(countSolutions(layoutThreeSolutions, 2)).toBe(2);
    expect(countSolutions(layoutThreeSolutions, 1)).toBe(1);
  });

  it('returns 0 and null for a 4x4 layout with no solution', () => {
    // prettier-ignore
    const unsolvable4x4: Layout = {
      size: 4,
      regions: [
        0, 0, 0, 0,
        0, 0, 0, 0,
        1, 1, 2, 2,
        1, 3, 2, 3,
      ],
    };

    expect(countSolutions(unsolvable4x4, 100)).toBe(0);
    expect(solve(unsolvable4x4)).toBeNull();
  });

  it('handles 1x1 and 16x16 layouts without mask overflow', () => {
    const layout1x1: Layout = { size: 1, regions: [0] };
    expect(countSolutions(layout1x1, 10)).toBe(1);
    expect(solve(layout1x1)).toEqual([0]);

    const regions16 = Array.from({ length: 16 * 16 }, (_, idx) =>
      Math.floor(idx / 16),
    );
    const layout16x16: Layout = { size: 16, regions: regions16 };

    const sol = solve(layout16x16);
    expect(sol).not.toBeNull();
    if (sol !== null) {
      expect(sol).toHaveLength(16);
      expect(sol).toContain(15);
      const cookies = sol.map((col, row) => row * 16 + col);
      expect(isSolved(layout16x16, cookies)).toBe(true);
    }
    expect(countSolutions(layout16x16, 2)).toBe(2);
  });

  it('returns 0 / null safely on malformed layouts and non-positive limits', () => {
    const valid2x2: Layout = { size: 2, regions: [0, 0, 1, 1] };
    expect(countSolutions(valid2x2, 0)).toBe(0);
    expect(countSolutions(valid2x2, -3)).toBe(0);
    expect(countSolutions(valid2x2, Number.NaN)).toBe(0);

    const malformedLayouts: Layout[] = [
      { size: 0, regions: [] },
      { size: -2, regions: [0, 0, 1, 1] },
      { size: 2.5, regions: [0, 0, 1, 1] },
      { size: Number.NaN, regions: [0] },
      { size: 31, regions: new Array<number>(31 * 31).fill(0) },
      { size: 4, regions: [0, 1, 2, 3] },
      { size: 2, regions: [0, 1, 0, 2] },
      { size: 2, regions: [0, 1, -1, 0] },
      { size: 2, regions: [0, 1, 0.5, 1] },
    ];

    for (const layout of malformedLayouts) {
      expect(countSolutions(layout, 10)).toBe(0);
      expect(solve(layout)).toBeNull();
    }
  });
});
