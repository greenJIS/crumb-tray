import { describe, expect, it } from 'vitest';
import { TIER_IDS, TIERS } from './tiers.ts';

describe('TIERS and TIER_IDS', () => {
  it('lists all 5 tiers in easy-to-master order', () => {
    expect(TIER_IDS).toEqual(['easy', 'medium', 'hard', 'expert', 'master']);
    expect(TIER_IDS).toHaveLength(5);
  });

  it('defines exact tray size ranges and technique levels per tier', () => {
    expect(TIERS.easy).toEqual({
      id: 'easy',
      minSize: 5,
      maxSize: 6,
      techniqueLevel: 1,
    });
    expect(TIERS.medium).toEqual({
      id: 'medium',
      minSize: 7,
      maxSize: 8,
      techniqueLevel: 2,
    });
    expect(TIERS.hard).toEqual({
      id: 'hard',
      minSize: 9,
      maxSize: 10,
      techniqueLevel: 3,
    });
    expect(TIERS.expert).toEqual({
      id: 'expert',
      minSize: 11,
      maxSize: 12,
      techniqueLevel: 4,
    });
    expect(TIERS.master).toEqual({
      id: 'master',
      minSize: 13,
      maxSize: 16,
      techniqueLevel: 5,
    });
  });
});
