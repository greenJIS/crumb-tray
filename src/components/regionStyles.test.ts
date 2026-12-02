import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { REGION_NAMES } from '../lib/text.ts';
import { contrastRatio } from '../test/contrast.ts';
import { REGION_BG, REGION_HEX, REGION_PATTERN } from './regionStyles.ts';

const SHAPE_CLASSES = [
  'pattern-h',
  'pattern-v',
  'pattern-d1',
  'pattern-d2',
  'pattern-cross',
  'pattern-check',
  'pattern-grid',
  'pattern-ring',
] as const;

const WEIGHT_CLASSES = ['pattern-thin', 'pattern-thick'] as const;

const CLOSE_PAIRS: readonly (readonly [number, number])[] = [
  [0, 3],
  [0, 5],
  [0, 8],
  [0, 15],
  [1, 2],
  [1, 6],
  [1, 8],
  [1, 9],
  [1, 13],
  [2, 3],
  [2, 6],
  [2, 8],
  [2, 10],
  [2, 11],
  [2, 12],
  [2, 13],
  [3, 4],
  [3, 8],
  [3, 10],
  [3, 12],
  [3, 14],
  [3, 15],
  [4, 7],
  [4, 14],
  [5, 13],
  [5, 15],
  [6, 8],
  [6, 9],
  [6, 10],
  [6, 11],
  [6, 13],
  [7, 14],
  [8, 9],
  [8, 13],
  [9, 11],
  [10, 11],
  [10, 12],
  [11, 13],
  [12, 14],
  [12, 15],
];

describe('regionStyles', () => {
  it('defines 16 unique hex colours matching REGION_NAMES', () => {
    expect(REGION_HEX).toHaveLength(16);
    expect(REGION_HEX).toHaveLength(REGION_NAMES.length);
    expect(new Set(REGION_HEX).size).toBe(16);
    expect(REGION_BG).toHaveLength(16);
    REGION_BG.forEach((cls, index) => {
      expect(cls).toBe(`bg-region-${index}`);
    });
  });

  it('meets at least 4.5:1 contrast against cocoa ink (#5a3a1a)', () => {
    for (const hex of REGION_HEX) {
      expect(contrastRatio(hex, '#5a3a1a')).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('matches the --color-region-N tokens in src/index.css', () => {
    const cssPath = resolve(process.cwd(), 'src/index.css');
    const css = readFileSync(cssPath, 'utf8');

    REGION_HEX.forEach((hex, index) => {
      const pattern = new RegExp(`--color-region-${index}:\\s*${hex};`, 'i');
      expect(css).toMatch(pattern);
    });
  });

  it('defines 16 unique pattern strings of one shape and one weight', () => {
    expect(REGION_PATTERN).toHaveLength(16);
    expect(new Set(REGION_PATTERN).size).toBe(16);
    for (const entry of REGION_PATTERN) {
      const parts = entry.split(' ');
      expect(parts).toHaveLength(2);
      expect(SHAPE_CLASSES).toContain(parts[0]);
      expect(WEIGHT_CLASSES).toContain(parts[1]);
    }
  });

  it('declares an @utility rule in src/index.css for every pattern class', () => {
    const css = readFileSync(resolve(process.cwd(), 'src/index.css'), 'utf8');
    for (const cls of [...SHAPE_CLASSES, ...WEIGHT_CLASSES]) {
      expect(css).toContain(`@utility ${cls} {`);
    }
  });

  it('assigns different shapes to every close colour pair', () => {
    expect(CLOSE_PAIRS).toHaveLength(40);
    for (const [a, b] of CLOSE_PAIRS) {
      const shapeA = REGION_PATTERN[a]?.split(' ')[0];
      const shapeB = REGION_PATTERN[b]?.split(' ')[0];
      expect(shapeA, `pair (${a}, ${b})`).not.toBe(shapeB);
    }
  });
});
