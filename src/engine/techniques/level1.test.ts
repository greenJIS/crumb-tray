import { describe, expect, it } from 'vitest';
import {
  collectContradictingUnits,
  eliminate,
  hasContradiction,
  initialCandidates,
  isComplete,
  placeCookie,
} from '../candidates.ts';
import type { Layout } from '../types.ts';
import { applyStep, findStep, type Step } from './index.ts';
import { findLevel1 } from './level1.ts';

// 5x5 layout with 5 connected regions and unique solution [0, 2, 4, 1, 3]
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

describe('candidates model', () => {
  it('initialCandidates opens every cell and copies regions without aliasing', () => {
    const regionsCopy = [...LAYOUT_5X5.regions];
    const layout: Layout = { size: 5, regions: regionsCopy };
    const c = initialCandidates(layout);

    expect(c.size).toBe(5);
    expect(c.regions).toEqual(LAYOUT_5X5.regions);
    expect(c.open).toHaveLength(25);
    expect(c.open.every(Boolean)).toBe(true);
    expect(c.placed).toEqual([]);

    regionsCopy[0] = 4;
    expect(c.regions[0]).toBe(0);
  });

  it('placeCookie closes row, column, region, and all 8 neighbours while leaving unrelated cells open', () => {
    // Place at center-ish cell 6 (row 1, col 1, region 3) on LAYOUT_5X5
    const before = initialCandidates(LAYOUT_5X5);
    const beforeOpenSnapshot = [...before.open];
    const beforePlacedSnapshot = [...before.placed];

    const after = placeCookie(before, 6);

    // Purity check
    expect(before.open).toEqual(beforeOpenSnapshot);
    expect(before.placed).toEqual(beforePlacedSnapshot);
    expect(after.placed).toEqual([6]);

    // Closed by row 1: 5, 6, 7, 8, 9
    // Closed by col 1: 1, 6, 11, 16, 21
    // Closed by region 3: 6, 10, 11, 15, 16, 20
    // Closed by 8 neighbours of 6 (row 1, col 1): 0, 1, 2, 5, 7, 10, 11, 12
    const expectedClosed = new Set([
      0, 1, 2, 5, 6, 7, 8, 9, 10, 11, 12, 15, 16, 20, 21,
    ]);

    for (let cell = 0; cell < 25; cell++) {
      expect(after.open[cell]).toBe(!expectedClosed.has(cell));
    }

    // Spot-check unrelated open cells (e.g., 3, 4, 13, 14, 17, 18, 19, 22, 23, 24)
    for (const cell of [3, 4, 13, 14, 17, 18, 19, 22, 23, 24]) {
      expect(after.open[cell]).toBe(true);
    }
  });

  it('eliminate closes only the specified cells without mutating input', () => {
    const before = initialCandidates(LAYOUT_5X5);
    const after = eliminate(before, [1, 2, 12]);

    expect(before.open[1]).toBe(true);
    expect(before.open[2]).toBe(true);
    expect(before.open[12]).toBe(true);

    expect(after.open[1]).toBe(false);
    expect(after.open[2]).toBe(false);
    expect(after.open[12]).toBe(false);
    expect(after.open[0]).toBe(true);
    expect(after.placed).toEqual([]);
  });

  it('hasContradiction detects an empty region, row, or column with no placed cookie', () => {
    const base = initialCandidates(LAYOUT_5X5);
    expect(hasContradiction(base)).toBe(false);

    // Close all cells in region 0: cells 0, 1, 2, 5
    const noRegion0 = eliminate(base, [0, 1, 2, 5]);
    expect(hasContradiction(noRegion0)).toBe(true);

    // Close all cells in row 4: cells 20, 21, 22, 23, 24
    const noRow4 = eliminate(base, [20, 21, 22, 23, 24]);
    expect(hasContradiction(noRow4)).toBe(true);

    // Close all cells in col 3: cells 3, 8, 13, 18, 23
    const noCol3 = eliminate(base, [3, 8, 13, 18, 23]);
    expect(hasContradiction(noCol3)).toBe(true);
  });

  it('hasContradiction returns false when a closed row/col/region has a placed cookie', () => {
    let c = initialCandidates(LAYOUT_5X5);
    c = placeCookie(c, 0);
    expect(hasContradiction(c)).toBe(false);
    expect(collectContradictingUnits(c)).toEqual({ regions: [], lines: [] });
  });

  it('collectContradictingUnits returns all empty regions and lines in deterministic order', () => {
    const base = initialCandidates(LAYOUT_5X5);
    expect(collectContradictingUnits(base)).toEqual({
      regions: [],
      lines: [],
    });

    // Closing region 0, row 4, and col 3 at once leaves all three contradicting.
    const multi = eliminate(
      base,
      [0, 1, 2, 5, 20, 21, 22, 23, 24, 3, 8, 13, 18],
    );
    expect(collectContradictingUnits(multi)).toEqual({
      regions: [0],
      lines: ['col:3', 'row:4'],
    });
    expect(
      collectContradictingUnits(initialCandidates({ size: 0, regions: [] })),
    ).toEqual({ regions: [], lines: [] });
  });

  it('isComplete returns false until all cookies are validly placed', () => {
    let c = initialCandidates(LAYOUT_5X5);
    expect(isComplete(c)).toBe(false);

    for (const cell of [0, 7, 14, 16]) {
      c = placeCookie(c, cell);
      expect(isComplete(c)).toBe(false);
    }

    c = placeCookie(c, 23);
    expect(isComplete(c)).toBe(true);
  });
});

describe('level 1 techniques', () => {
  it('finds single-in-region when a region has exactly one open cell', () => {
    // Region 0 has cells [0, 1, 2, 5]. Eliminate 1, 2, 5 so only cell 0 remains open.
    const c = eliminate(initialCandidates(LAYOUT_5X5), [1, 2, 5]);
    const step = findStep(c, 1);

    expect(step).not.toBeNull();
    expect(step?.level).toBe(1);
    expect(step?.technique).toBe('single-in-region');
    expect(step?.place).toBe(0);
    expect(step?.regions).toEqual([0]);
    expect(step?.lines).toEqual([]);

    // eliminate must list all other open cells closed by placing at 0
    const afterPlace = placeCookie(c, 0);
    const expectedEliminate: number[] = [];
    for (let i = 0; i < 25; i++) {
      if (i !== 0 && c.open[i] && !afterPlace.open[i]) {
        expectedEliminate.push(i);
      }
    }
    expect(step?.eliminate).toEqual(expectedEliminate);

    const applied = applyStep(c, step as Step);
    expect(applied).toEqual(afterPlace);
  });

  it('finds single-in-row when a row has exactly one open cell and no single-in-region applies', () => {
    // prettier-ignore
    const layout: Layout = {
      size: 5,
      regions: [
        0, 0, 1, 2, 3,
        0, 0, 1, 2, 3,
        4, 4, 1, 2, 3,
        4, 4, 1, 2, 3,
        4, 4, 4, 2, 3,
      ],
    };
    // Eliminate 0, 1, 2, 3 so cell 4 is the only open cell in row 0,
    // while every region still has at least 2 open cells.
    const c = eliminate(initialCandidates(layout), [0, 1, 2, 3]);
    const step = findLevel1(c);

    expect(step).not.toBeNull();
    expect(step?.level).toBe(1);
    expect(step?.technique).toBe('single-in-row');
    expect(step?.place).toBe(4);
    expect(step?.regions).toEqual([]);
    expect(step?.lines).toEqual(['row:0']);
    // Placing at 4 (row 0, col 4, region 3) closes neighbour 8 and col 4 / region 3 cells: 8, 9, 14, 19, 24
    expect(step?.eliminate).toEqual([8, 9, 14, 19, 24]);
  });

  it('finds single-in-column when a column has exactly one open cell and no single-in-region or single-in-row applies', () => {
    // prettier-ignore
    const layout: Layout = {
      size: 5,
      regions: [
        0, 0, 1, 2, 3,
        0, 0, 1, 2, 3,
        4, 4, 1, 2, 3,
        4, 4, 1, 2, 3,
        4, 4, 4, 2, 3,
      ],
    };
    // Col 0 cells: 0(r0), 5(r0), 10(r4), 15(r4), 20(r4).
    // Eliminate 0, 5, 10, 15 so only cell 20 (row 4, col 0, region 4) is open in col 0.
    // Check regions: r0=[1, 6], r1=[2, 7, 12, 17], r2=[3, 8, 13, 18, 23], r3=[4, 9, 14, 19, 24], r4=[11, 16, 20, 21, 22]
    // Check rows: row 0=[1..4], row 1=[6..9], row 2=[11..14], row 3=[16..19], row 4=[20..24]
    // Check cols: col 0=[20], cols 1..4 each have >= 5 open cells.
    const c = eliminate(initialCandidates(layout), [0, 5, 10, 15]);
    const step = findStep(c, 1);

    expect(step).not.toBeNull();
    expect(step?.level).toBe(1);
    expect(step?.technique).toBe('single-in-column');
    expect(step?.place).toBe(20);
    expect(step?.regions).toEqual([]);
    expect(step?.lines).toEqual(['col:0']);
  });

  it('returns null from findStep on a complete state', () => {
    let c = initialCandidates(LAYOUT_5X5);
    for (const cell of [0, 7, 14, 16, 23]) {
      c = placeCookie(c, cell);
    }

    expect(isComplete(c)).toBe(true);
    expect(findStep(c, 1)).toBeNull();
    expect(findStep(c, 5)).toBeNull();
  });

  it('returns null from findStep when no level 1 deduction is available', () => {
    const c = initialCandidates(LAYOUT_5X5);
    expect(findStep(c, 1)).toBeNull();
  });

  it('applyStep handles elimination steps via eliminate()', () => {
    const c = initialCandidates(LAYOUT_5X5);
    const step: Step = {
      level: 2,
      technique: 'region-in-line',
      place: null,
      eliminate: [3, 4],
      regions: [0],
      lines: ['row:0'],
    };

    const next = applyStep(c, step);
    expect(next.open[3]).toBe(false);
    expect(next.open[4]).toBe(false);
    expect(next.open[0]).toBe(true);
    expect(next.placed).toEqual([]);
  });

  it('solves a level-1-solvable 5x5 layout to completion via findStep and applyStep', () => {
    // prettier-ignore
    const solvable5x5: Layout = {
      size: 5,
      regions: [
        0, 1, 2, 2, 2,
        1, 1, 1, 4, 2,
        3, 3, 4, 4, 2,
        3, 3, 3, 4, 4,
        3, 4, 4, 4, 4,
      ],
    };

    let c = initialCandidates(solvable5x5);
    const steps: Step[] = [];

    while (!isComplete(c)) {
      const step = findStep(c, 1);
      expect(step).not.toBeNull();
      steps.push(step as Step);
      c = applyStep(c, step as Step);
    }

    expect(steps).toHaveLength(5);
    expect(c.placed).toEqual([0, 7, 14, 16, 23]);
    expect(hasContradiction(c)).toBe(false);
    expect(findStep(c, 1)).toBeNull();
  });
});
