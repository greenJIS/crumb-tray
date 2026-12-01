import { TIER_IDS } from '../engine/index.ts';
import { emptyStats, type Stats, type TierStats } from '../game/stats.ts';
import {
  isFiniteNonNegative,
  isNonNegativeInt,
  isRecord,
  readEnvelope,
  STORAGE_KEYS,
  writeEnvelope,
} from './envelope.ts';

const STATS_VERSION = 1;

function parseTierStats(value: unknown): TierStats | null {
  if (!isRecord(value)) return null;
  if (!isNonNegativeInt(value.solved)) return null;
  if (value.bestMs !== null && !isFiniteNonNegative(value.bestMs)) {
    return null;
  }
  if (!isNonNegativeInt(value.streak)) return null;

  return {
    solved: value.solved,
    bestMs: value.bestMs,
    streak: value.streak,
  };
}

function parseStats(data: unknown): Stats | null {
  if (!isRecord(data)) return null;
  if (!isRecord(data.tiers)) return null;
  if (!isRecord(data.nextLevel)) return null;
  if (!isNonNegativeInt(data.solvedSinceGift)) return null;
  if (!isNonNegativeInt(data.bonusHints)) return null;

  const result = emptyStats();
  result.solvedSinceGift = data.solvedSinceGift;
  result.bonusHints = data.bonusHints;

  for (const tier of TIER_IDS) {
    const tierStats = parseTierStats(data.tiers[tier]);
    if (tierStats === null) return null;
    result.tiers[tier] = tierStats;

    const level = data.nextLevel[tier];
    if (!isNonNegativeInt(level)) return null;
    result.nextLevel[tier] = level;
  }

  return result;
}

/**
 * Loads player statistics from localStorage, returning emptyStats if invalid.
 */
export function loadStats(): Stats {
  return (
    readEnvelope(STORAGE_KEYS.stats, STATS_VERSION, parseStats) ?? emptyStats()
  );
}

/**
 * Persists player statistics to localStorage.
 */
export function saveStats(stats: Stats): void {
  writeEnvelope(STORAGE_KEYS.stats, STATS_VERSION, stats);
}
