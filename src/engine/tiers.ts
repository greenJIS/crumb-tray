import type { TechniqueLevel, TierId } from './types.ts';

export interface TierConfig {
  id: TierId;
  minSize: number;
  maxSize: number;
  techniqueLevel: TechniqueLevel;
}

export const TIER_IDS: readonly TierId[] = [
  'easy',
  'medium',
  'hard',
  'expert',
  'master',
] as const;

export const TIERS: Record<TierId, TierConfig> = {
  easy: { id: 'easy', minSize: 5, maxSize: 6, techniqueLevel: 1 },
  medium: { id: 'medium', minSize: 7, maxSize: 8, techniqueLevel: 2 },
  hard: { id: 'hard', minSize: 9, maxSize: 10, techniqueLevel: 3 },
  expert: { id: 'expert', minSize: 11, maxSize: 12, techniqueLevel: 4 },
  master: { id: 'master', minSize: 13, maxSize: 16, techniqueLevel: 5 },
};
