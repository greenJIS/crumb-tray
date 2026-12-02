import { describe, expect, it } from 'vitest';
import type { Puzzle, TechniqueName } from '../engine/index.ts';
import type { Hint } from '../game/hints.ts';
import type { CellState } from '../game/types.ts';
import {
  cellLabel,
  hintText,
  NO_HINT_TEXT,
  NOTICE_NEED_DOUBLE_TAP,
  NOTICE_NEED_HOLD,
  REGION_NAMES,
  SCENE_FALLBACK_TEXT,
  TECHNIQUE_TEXT,
} from './text.ts';

const ALL_TECHNIQUES: readonly TechniqueName[] = [
  'single-in-region',
  'single-in-row',
  'single-in-column',
  'region-in-line',
  'line-in-region',
  'adjacent-block',
  'subset-2',
  'subset-3',
  'subset-4',
  'contradiction',
];

describe('TECHNIQUE_TEXT', () => {
  it('provides a non-empty string for every TechniqueName', () => {
    const typed: Record<TechniqueName, string> = TECHNIQUE_TEXT;
    for (const name of ALL_TECHNIQUES) {
      expect(typeof typed[name]).toBe('string');
      expect(typed[name].trim().length).toBeGreaterThan(0);
    }
    expect(Object.keys(typed)).toHaveLength(ALL_TECHNIQUES.length);
  });
});

describe('hintText', () => {
  it('returns non-empty text for wrong-crumbs naming the count', () => {
    const hint: Hint = { kind: 'wrong-crumbs', cells: [1, 4] };
    const text = hintText(hint);
    expect(text.trim().length).toBeGreaterThan(0);
    expect(text).toContain('2');
  });

  it('returns non-empty text for step naming the technique and coordinates when size is given', () => {
    const hint: Hint = {
      kind: 'step',
      step: {
        level: 1,
        technique: 'single-in-region',
        place: 14,
        eliminate: [],
        regions: [3],
        lines: [],
      },
      cells: [14],
    };

    const plain = hintText(hint);
    expect(plain.trim().length).toBeGreaterThan(0);
    expect(plain).toContain('single-in-region');
    expect(plain).toContain(TECHNIQUE_TEXT['single-in-region']);

    const withSize = hintText(hint, 5);
    expect(withSize).toContain('single-in-region');
    expect(withSize).toContain('row 3, column 5');
  });

  it('returns non-empty text for region naming the region from REGION_NAMES', () => {
    const hint: Hint = { kind: 'region', region: 3, cells: [10, 11] };
    const text = hintText(hint);
    expect(text.trim().length).toBeGreaterThan(0);
    expect(text).toContain(REGION_NAMES[3]);
  });
});

describe('REGION_NAMES and constants', () => {
  it('lists 16 unique region names in exact order', () => {
    expect(REGION_NAMES).toEqual([
      'vanilla',
      'chocolate',
      'strawberry',
      'mint',
      'blueberry',
      'lemon',
      'caramel',
      'lavender',
      'peach',
      'matcha',
      'raspberry',
      'tangerine',
      'seafoam',
      'honey',
      'sky',
      'coconut',
    ]);
    expect(new Set(REGION_NAMES).size).toBe(16);
  });

  it('exports the expected notice and empty-hint strings', () => {
    expect(NO_HINT_TEXT).toBe('No hint available right now.');
    expect(NOTICE_NEED_DOUBLE_TAP).toBe('Double tap to place a cookie.');
    expect(NOTICE_NEED_HOLD).toBe('Press and hold to place a cookie.');
    expect(SCENE_FALLBACK_TEXT).toBe(
      '3D view is unavailable. Showing the flat board.',
    );
  });
});

describe('cellLabel', () => {
  it('formats 1-based row, column, region name, and cell state', () => {
    const puzzle: Puzzle = {
      size: 5,
      regions: Array.from({ length: 25 }, (_, i) => (i === 14 ? 3 : 0)),
      solution: [0, 2, 4, 1, 3],
    };
    const cells: CellState[] = Array.from({ length: 25 }, () => 'empty');
    cells[0] = 'crumb';
    cells[1] = 'cookie';
    cells[2] = 'locked';

    expect(cellLabel(puzzle, cells, 14)).toBe(
      'row 3, column 5, region mint, empty',
    );
    expect(cellLabel(puzzle, cells, 0)).toBe(
      'row 1, column 1, region vanilla, crumb',
    );
    expect(cellLabel(puzzle, cells, 1)).toBe(
      'row 1, column 2, region vanilla, cookie',
    );
    expect(cellLabel(puzzle, cells, 2)).toBe(
      'row 1, column 3, region vanilla, locked crumb',
    );
    expect(cellLabel(puzzle, cells, 0, { conflict: false, hint: false })).toBe(
      'row 1, column 1, region vanilla, crumb',
    );
    expect(cellLabel(puzzle, cells, 0, { conflict: true, hint: false })).toBe(
      'row 1, column 1, region vanilla, crumb, conflict',
    );
    expect(cellLabel(puzzle, cells, 0, { conflict: false, hint: true })).toBe(
      'row 1, column 1, region vanilla, crumb, hint',
    );
    expect(cellLabel(puzzle, cells, 0, { conflict: true, hint: true })).toBe(
      'row 1, column 1, region vanilla, crumb, conflict, hint',
    );
  });
});
