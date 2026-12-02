import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { compositeHex, contrastRatio, readTokens } from './contrast.ts';

const css = readFileSync(resolve(process.cwd(), 'src/index.css'), 'utf8');
const tokens = readTokens(css);

function token(name: string): string {
  const value = tokens[name];
  expect(value, `missing token --color-${name}`).toMatch(/^#[0-9a-f]{6}$/i);
  return value;
}

const REGIONS = Array.from({ length: 16 }, (_, i) => `region-${i}`);

describe('theme contrast', () => {
  it('meets at least 4.5:1 for cocoa on cream', () => {
    expect(
      contrastRatio(token('cocoa'), token('cream')),
    ).toBeGreaterThanOrEqual(4.5);
  });

  it('meets at least 4.5:1 for cocoa-deep on crust', () => {
    expect(
      contrastRatio(token('cocoa-deep'), token('crust')),
    ).toBeGreaterThanOrEqual(4.5);
  });

  it('meets at least 4.5:1 for cocoa at alpha 0.75 and 0.85 over cream against cream', () => {
    const cocoa = token('cocoa');
    const cream = token('cream');
    expect(
      contrastRatio(compositeHex(cocoa, cream, 0.75), cream),
    ).toBeGreaterThanOrEqual(4.5);
    expect(
      contrastRatio(compositeHex(cocoa, cream, 0.85), cream),
    ).toBeGreaterThanOrEqual(4.5);
  });

  it('meets at least 4.5:1 for cocoa over crust at alpha 0.15 composited on cream', () => {
    const bannerBg = compositeHex(token('crust'), token('cream'), 0.15);
    expect(contrastRatio(token('cocoa'), bannerBg)).toBeGreaterThanOrEqual(4.5);
  });

  it('meets at least 3:1 for focus on cream and each region-0 to region-15', () => {
    const focus = token('focus');
    expect(contrastRatio(focus, token('cream'))).toBeGreaterThanOrEqual(3);
    for (const region of REGIONS) {
      expect(
        contrastRatio(focus, token(region)),
        `focus on ${region}`,
      ).toBeGreaterThanOrEqual(3);
    }
  });

  it('meets at least 3:1 for conflict on each region-0 to region-15', () => {
    const conflict = token('conflict');
    for (const region of REGIONS) {
      expect(
        contrastRatio(conflict, token(region)),
        `conflict on ${region}`,
      ).toBeGreaterThanOrEqual(3);
    }
  });

  it('meets at least 3:1 for cocoa-deep on each region-0 to region-15', () => {
    const cocoaDeep = token('cocoa-deep');
    for (const region of REGIONS) {
      expect(
        contrastRatio(cocoaDeep, token(region)),
        `cocoa-deep on ${region}`,
      ).toBeGreaterThanOrEqual(3);
    }
  });
});
