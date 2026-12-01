import { afterEach, describe, expect, it, vi } from 'vitest';
import { crumbOffsets, sprinklePaths } from './scatter.ts';

describe('scatter', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('produces identical output for the same seed', () => {
    expect(crumbOffsets(42, 5)).toEqual(crumbOffsets(42, 5));
    expect(sprinklePaths(42, 24)).toEqual(sprinklePaths(42, 24));
  });

  it('produces different output for seeds 1 and 2', () => {
    expect(crumbOffsets(1, 0)).not.toEqual(crumbOffsets(2, 0));
    expect(sprinklePaths(1, 16)).not.toEqual(sprinklePaths(2, 16));
  });

  it('keeps crumbOffsets(7, 3) within +-0.35 and distinct from cell 4', () => {
    const offsets3 = crumbOffsets(7, 3);
    const offsets4 = crumbOffsets(7, 4);

    expect(offsets3.length).toBeGreaterThan(0);
    for (const [x, z] of offsets3) {
      expect(Math.abs(x)).toBeLessThanOrEqual(0.35);
      expect(Math.abs(z)).toBeLessThanOrEqual(0.35);
    }
    expect(offsets3).not.toEqual(offsets4);
  });

  it('returns count sprinklePaths with unit upward directions and positive speeds', () => {
    const paths = sprinklePaths(1, 120);

    expect(paths).toHaveLength(120);
    for (const path of paths) {
      const [dx, dy, dz] = path.dir;
      const len = Math.hypot(dx, dy, dz);
      expect(len).toBeCloseTo(1, 10);
      expect(dy).toBeGreaterThan(0);
      expect(path.speed).toBeGreaterThan(0);
    }
    expect(sprinklePaths(1, 0)).toEqual([]);
  });

  it('never calls Math.random', () => {
    const spy = vi.spyOn(Math, 'random');

    crumbOffsets(7, 3);
    sprinklePaths(1, 120);

    expect(spy).not.toHaveBeenCalled();
  });
});
