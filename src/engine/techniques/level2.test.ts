import { describe, expect, it } from 'vitest';
import { eliminate, initialCandidates } from '../candidates.ts';
import type { Layout } from '../types.ts';
import { applyStep, findStep, type Step } from './index.ts';
import { findLevel2 } from './level2.ts';

describe('level 2 techniques', () => {
  it('finds region-in-line when a region is confined to a single row', () => {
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
    // Region 0 has cells [0, 1, 5, 6]. Eliminating 5 and 6 confines it to row 0.
    // Every region, row, and column still has >= 2 open cells (no level 1 step).
    const c = eliminate(initialCandidates(layout), [5, 6]);

    expect(findStep(c, 1)).toBeNull();

    const step = findStep(c, 2);
    expect(step).not.toBeNull();
    expect(step?.level).toBe(2);
    expect(step?.technique).toBe('region-in-line');
    expect(step?.place).toBeNull();
    expect(step?.eliminate).toEqual([2, 3, 4]);
    expect(step?.regions).toEqual([0]);
    expect(step?.lines).toEqual(['row:0']);

    const next = applyStep(c, step as Step);
    expect(next.open[2]).toBe(false);
    expect(next.open[3]).toBe(false);
    expect(next.open[4]).toBe(false);
    expect(next.open[0]).toBe(true);
    expect(next.open[1]).toBe(true);
  });

  it('finds region-in-line when a region is confined to a single column', () => {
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
    // Eliminating 1 and 6 confines region 0 to col 0 ([0, 5]).
    const c = eliminate(initialCandidates(layout), [1, 6]);
    const step = findLevel2(c);

    expect(step).not.toBeNull();
    expect(step?.level).toBe(2);
    expect(step?.technique).toBe('region-in-line');
    expect(step?.place).toBeNull();
    expect(step?.eliminate).toEqual([10, 15, 20]);
    expect(step?.regions).toEqual([0]);
    expect(step?.lines).toEqual(['col:0']);
  });

  it('finds line-in-region when a row is confined to a single region', () => {
    // prettier-ignore
    const layout: Layout = {
      size: 5,
      regions: [
        0, 0, 0, 1, 2,
        0, 0, 1, 2, 2,
        3, 1, 1, 4, 2,
        3, 3, 4, 4, 2,
        3, 3, 4, 4, 4,
      ],
    };
    // Eliminating 3 and 4 leaves row 0 open only at [0, 1, 2], all in region 0.
    // No level 1 or region-in-line step applies.
    const c = eliminate(initialCandidates(layout), [3, 4]);

    expect(findStep(c, 1)).toBeNull();

    const step = findStep(c, 2);
    expect(step).not.toBeNull();
    expect(step?.level).toBe(2);
    expect(step?.technique).toBe('line-in-region');
    expect(step?.place).toBeNull();
    expect(step?.eliminate).toEqual([5, 6]);
    expect(step?.regions).toEqual([0]);
    expect(step?.lines).toEqual(['row:0']);
  });

  it('finds line-in-region when a column is confined to a single region', () => {
    // Transpose of the row-confined layout above.
    // prettier-ignore
    const layout: Layout = {
      size: 5,
      regions: [
        0, 0, 3, 3, 3,
        0, 0, 1, 3, 3,
        0, 1, 1, 4, 4,
        1, 2, 4, 4, 4,
        2, 2, 2, 2, 4,
      ],
    };
    // Eliminating 15 and 20 leaves col 0 open only at [0, 5, 10], all in region 0.
    const c = eliminate(initialCandidates(layout), [15, 20]);
    const step = findLevel2(c);

    expect(step).not.toBeNull();
    expect(step?.level).toBe(2);
    expect(step?.technique).toBe('line-in-region');
    expect(step?.place).toBeNull();
    expect(step?.eliminate).toEqual([1, 6]);
    expect(step?.regions).toEqual([0]);
    expect(step?.lines).toEqual(['col:0']);
  });

  it('finds adjacent-block when placing in a cell causes a contradiction', () => {
    // prettier-ignore
    const layout: Layout = {
      size: 5,
      regions: [
        0, 0, 0, 2, 2,
        0, 1, 1, 2, 2,
        3, 3, 1, 4, 2,
        3, 3, 4, 4, 4,
        3, 3, 4, 4, 4,
      ],
    };
    // Region 1 is [6, 7, 12]. Placing at cell 2 closes 6, 7 (neighbours) and 12 (col 2),
    // leaving region 1 with no cookie and no open cells. Cells 0 and 1 do not contradict.
    const c = initialCandidates(layout);

    expect(findStep(c, 1)).toBeNull();

    const step = findStep(c, 2);
    expect(step).not.toBeNull();
    expect(step?.level).toBe(2);
    expect(step?.technique).toBe('adjacent-block');
    expect(step?.place).toBeNull();
    expect(step?.eliminate).toEqual([2]);
    expect(step?.regions).toEqual([1]);
    expect(step?.lines).toEqual([]);
  });

  it('returns the level 1 step first from findStep(c, 2) when a level 1 step exists', () => {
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
    // Region 0 has only cell 0 open (single-in-region, level 1),
    // while region 1..4 / lines could also yield level 2 deductions.
    const c = eliminate(initialCandidates(layout), [1, 5, 6]);
    const step = findStep(c, 2);

    expect(step).not.toBeNull();
    expect(step?.level).toBe(1);
    expect(step?.technique).toBe('single-in-region');
    expect(step?.place).toBe(0);
  });

  it('returns null when no level 2 deduction is available', () => {
    // 6x6 layout of 2x3 regions: every region spans 2 rows and 3 cols, every
    // line spans >= 2 regions, and no single placement empties any unit.
    // prettier-ignore
    const layout: Layout = {
      size: 6,
      regions: [
        0, 0, 0, 1, 1, 1,
        0, 0, 0, 1, 1, 1,
        2, 2, 2, 3, 3, 3,
        2, 2, 2, 3, 3, 3,
        4, 4, 4, 5, 5, 5,
        4, 4, 4, 5, 5, 5,
      ],
    };
    const c = initialCandidates(layout);

    expect(findLevel2(c)).toBeNull();
    expect(findStep(c, 2)).toBeNull();
  });
});
