import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { REGION_NAMES } from '../lib/text.ts';
import { contrastRatio } from '../test/contrast.ts';
import { REGION_BG, REGION_HEX } from './regionStyles.ts';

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
});
