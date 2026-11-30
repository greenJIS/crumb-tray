import { describe, expect, it } from 'vitest';
import {
  eliminate,
  hasContradiction,
  initialCandidates,
} from '../candidates.ts';
import type { Layout } from '../types.ts';
import { applyStep, findStep } from './index.ts';
import { findLevel5 } from './level5.ts';
import { findLevel3, findLevel4, findSubset } from './subsets.ts';

function transposeLayout(layout: Layout): Layout {
  const { size, regions } = layout;
  const out = new Array<number>(size * size);
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      out[col * size + row] = regions[row * size + col];
    }
  }
  return { size, regions: out };
}

// 6x6 layout where regions 0 and 1 are confined to rows 0 and 1,
// with no level 1 or level 2 step available initially.
// prettier-ignore
const SUBSET_2_REGIONS_IN_ROWS: Layout = {
  size: 6,
  regions: [
    0, 0, 0, 1, 1, 2,
    3, 0, 1, 1, 1, 2,
    3, 3, 4, 4, 2, 2,
    5, 3, 3, 4, 4, 2,
    5, 5, 3, 4, 4, 5,
    5, 5, 3, 4, 5, 5,
  ],
};

// 6x6 layout where rows 0 and 1 only contain regions 0 and 1,
// which also extend into row 2 (cells 12 and 17).
// prettier-ignore
const SUBSET_2_ROWS_IN_REGIONS: Layout = {
  size: 6,
  regions: [
    0, 0, 0, 1, 1, 1,
    0, 0, 1, 1, 1, 1,
    0, 2, 2, 2, 2, 1,
    3, 3, 2, 4, 4, 5,
    3, 3, 4, 4, 5, 5,
    3, 4, 4, 5, 5, 5,
  ],
};

// 7x7 layout where regions 0, 1, 2 are confined to rows 0, 1, 2,
// while region 3 also occupies cells 6, 13, 20 in those rows.
// prettier-ignore
const SUBSET_3_REGIONS_IN_ROWS: Layout = {
  size: 7,
  regions: [
    0, 0, 0, 0, 1, 2, 3,
    0, 1, 1, 1, 1, 2, 3,
    0, 1, 2, 2, 2, 2, 3,
    4, 4, 4, 5, 3, 3, 3,
    4, 4, 5, 5, 6, 3, 3,
    4, 5, 5, 6, 6, 6, 6,
    5, 5, 6, 6, 6, 6, 6,
  ],
};

// 7x7 layout where rows 0, 1, 2 only contain regions 0, 1, 2,
// which also extend into row 3 (cells 21, 24, 27).
// prettier-ignore
const SUBSET_3_ROWS_IN_REGIONS: Layout = {
  size: 7,
  regions: [
    0, 0, 0, 0, 1, 1, 2,
    0, 0, 1, 1, 1, 2, 2,
    0, 1, 1, 2, 2, 2, 2,
    0, 3, 3, 1, 4, 4, 2,
    3, 3, 5, 5, 4, 6, 6,
    3, 3, 5, 6, 6, 6, 6,
    5, 5, 4, 4, 4, 6, 6,
  ],
};

// 9x9 layout where regions 0, 1, 2, 3 are confined to rows 0..3,
// while region 4 also occupies cells 8, 17, 26, 35 in those rows.
// prettier-ignore
const SUBSET_4_REGIONS_IN_ROWS: Layout = {
  size: 9,
  regions: [
    0, 0, 0, 0, 0, 1, 2, 3, 4,
    0, 1, 1, 1, 1, 1, 2, 3, 4,
    0, 1, 2, 2, 2, 2, 2, 3, 4,
    0, 1, 2, 3, 3, 3, 3, 3, 4,
    5, 5, 5, 5, 6, 4, 4, 4, 4,
    5, 5, 6, 6, 6, 7, 4, 4, 8,
    5, 6, 6, 7, 7, 7, 8, 8, 8,
    6, 6, 7, 7, 8, 8, 8, 8, 8,
    7, 7, 7, 8, 8, 8, 8, 8, 8,
  ],
};

// 6x6 layout where eliminating cell 8 leaves no level 1..4 or subset-4 step,
// and placing cell 0 forces cell 20 via level 1 which empties region 2.
// prettier-ignore
const CONTRADICTION_6X6: Layout = {
  size: 6,
  regions: [
    0, 3, 4, 1, 4, 2,
    1, 0, 5, 3, 4, 5,
    3, 4, 2, 5, 0, 4,
    4, 5, 1, 0, 3, 5,
    5, 3, 4, 2, 0, 3,
    4, 5, 3, 4, 5, 3,
  ],
};

describe('subset techniques (level 3-5)', () => {
  it('finds subset-2 when 2 regions are confined to the same 2 rows', () => {
    const c = initialCandidates(SUBSET_2_REGIONS_IN_ROWS);

    expect(findStep(c, 2)).toBeNull();

    const step = findStep(c, 3);
    expect(step).not.toBeNull();
    expect(step?.level).toBe(3);
    expect(step?.technique).toBe('subset-2');
    expect(step?.place).toBeNull();
    expect(step?.regions).toEqual([0, 1]);
    expect(step?.lines).toEqual(['row:0', 'row:1']);
    expect(step?.eliminate).toEqual([5, 6, 11]);

    if (step !== null) {
      const next = applyStep(c, step);
      expect(next.open[5]).toBe(false);
      expect(next.open[6]).toBe(false);
      expect(next.open[11]).toBe(false);
      expect(next.open[0]).toBe(true);
    }
  });

  it('finds subset-2 when 2 regions are confined to the same 2 columns', () => {
    const c = initialCandidates(transposeLayout(SUBSET_2_REGIONS_IN_ROWS));

    expect(findStep(c, 2)).toBeNull();

    const step = findLevel3(c);
    expect(step).not.toBeNull();
    expect(step?.level).toBe(3);
    expect(step?.technique).toBe('subset-2');
    expect(step?.place).toBeNull();
    expect(step?.regions).toEqual([0, 1]);
    expect(step?.lines).toEqual(['col:0', 'col:1']);
    expect(step?.eliminate).toEqual([1, 30, 31]);
  });

  it('finds subset-2 when 2 rows are confined to the same 2 regions', () => {
    const c = initialCandidates(SUBSET_2_ROWS_IN_REGIONS);

    expect(findStep(c, 2)).toBeNull();

    const step = findSubset(c, 2);
    expect(step).not.toBeNull();
    expect(step?.level).toBe(3);
    expect(step?.technique).toBe('subset-2');
    expect(step?.place).toBeNull();
    expect(step?.regions).toEqual([0, 1]);
    expect(step?.lines).toEqual(['row:0', 'row:1']);
    expect(step?.eliminate).toEqual([12, 17]);
  });

  it('finds subset-2 when 2 columns are confined to the same 2 regions', () => {
    const c = initialCandidates(transposeLayout(SUBSET_2_ROWS_IN_REGIONS));

    expect(findStep(c, 2)).toBeNull();

    const step = findSubset(c, 2);
    expect(step).not.toBeNull();
    expect(step?.level).toBe(3);
    expect(step?.technique).toBe('subset-2');
    expect(step?.place).toBeNull();
    expect(step?.regions).toEqual([0, 1]);
    expect(step?.lines).toEqual(['col:0', 'col:1']);
    expect(step?.eliminate).toEqual([2, 32]);
  });

  it('returns null from findSubset when no cells can be eliminated', () => {
    // prettier-ignore
    const layout: Layout = {
      size: 6,
      regions: [
        0, 0, 0, 1, 1, 1,
        0, 0, 1, 1, 1, 1,
        2, 2, 2, 3, 3, 3,
        2, 2, 3, 3, 3, 3,
        4, 4, 4, 5, 5, 5,
        4, 4, 5, 5, 5, 5,
      ],
    };
    const c = initialCandidates(layout);
    expect(findSubset(c, 2)).toBeNull();
  });

  it('returns null from findSubset(c, 3) when 3 regions occupy only 2 lines', () => {
    // Regions 0, 1, 2 are confined to rows 0 and 1 while region 3 also occupies
    // cells 4 and 9 in those rows, and no valid subset-3 exists elsewhere.
    // prettier-ignore
    const layout: Layout = {
      size: 5,
      regions: [
        0, 0, 1, 2, 3,
        0, 1, 1, 2, 3,
        4, 4, 4, 4, 3,
        4, 3, 3, 3, 3,
        4, 4, 4, 4, 4,
      ],
    };
    const c = initialCandidates(layout);
    expect(findSubset(c, 3)).toBeNull();
    expect(findLevel4(c)).toBeNull();
  });

  it('finds subset-3 when 3 regions are confined to the same 3 rows', () => {
    const c = initialCandidates(SUBSET_3_REGIONS_IN_ROWS);

    expect(findStep(c, 3)).toBeNull();

    const step = findStep(c, 4);
    expect(step).not.toBeNull();
    expect(step?.level).toBe(4);
    expect(step?.technique).toBe('subset-3');
    expect(step?.place).toBeNull();
    expect(step?.regions).toEqual([0, 1, 2]);
    expect(step?.lines).toEqual(['row:0', 'row:1', 'row:2']);
    expect(step?.eliminate).toEqual([6, 13, 20]);
  });

  it('finds subset-3 when 3 columns are confined to the same 3 regions', () => {
    const c = initialCandidates(transposeLayout(SUBSET_3_ROWS_IN_REGIONS));

    expect(findStep(c, 3)).toBeNull();

    const step = findLevel4(c);
    expect(step).not.toBeNull();
    expect(step?.level).toBe(4);
    expect(step?.technique).toBe('subset-3');
    expect(step?.place).toBeNull();
    expect(step?.regions).toEqual([0, 1, 2]);
    expect(step?.lines).toEqual(['col:0', 'col:1', 'col:2']);
    expect(step?.eliminate).toEqual([3, 24, 45]);
  });

  it('finds subset-4 when 4 regions are confined to the same 4 rows', () => {
    const c = initialCandidates(SUBSET_4_REGIONS_IN_ROWS);

    expect(findStep(c, 4)).toBeNull();

    const step = findStep(c, 5);
    expect(step).not.toBeNull();
    expect(step?.level).toBe(5);
    expect(step?.technique).toBe('subset-4');
    expect(step?.place).toBeNull();
    expect(step?.regions).toEqual([0, 1, 2, 3]);
    expect(step?.lines).toEqual(['row:0', 'row:1', 'row:2', 'row:3']);
    expect(step?.eliminate).toEqual([8, 17, 26, 35]);
  });
});

describe('level 5 contradiction', () => {
  it('eliminates an open cell whose placement forces an empty region via level 1-2 propagation', () => {
    const c = eliminate(initialCandidates(CONTRADICTION_6X6), [8]);

    expect(findStep(c, 4)).toBeNull();
    expect(findSubset(c, 4)).toBeNull();

    const step = findStep(c, 5);
    expect(step).not.toBeNull();
    expect(step?.level).toBe(5);
    expect(step?.technique).toBe('contradiction');
    expect(step?.place).toBeNull();
    expect(step?.eliminate).toEqual([0]);
    expect(step?.regions).toEqual([2]);
    expect(step?.lines).toEqual([]);
  });

  it('returns null when the state already has a contradiction', () => {
    // Eliminate all cells of region 0 in CONTRADICTION_6X6 while keeping other units unsubsetted.
    const c = eliminate(
      initialCandidates(CONTRADICTION_6X6),
      [0, 7, 8, 16, 21, 28],
    );
    expect(hasContradiction(c)).toBe(true);
    expect(findLevel5(c)).toBeNull();
  });

  it('returns null for invalid or oversized candidate states', () => {
    expect(
      findSubset(initialCandidates({ size: 0, regions: [] }), 2),
    ).toBeNull();
    expect(
      findSubset(
        {
          size: 31,
          regions: new Array<number>(31 * 31).fill(0),
          open: new Array<boolean>(31 * 31).fill(true),
          placed: [],
        },
        2,
      ),
    ).toBeNull();
  });
});
