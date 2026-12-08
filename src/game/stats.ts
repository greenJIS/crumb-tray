import { TIER_IDS, type TierId } from '../engine/index.ts';

export interface TierUnlockStatus {
  readonly unlocked: boolean;
  readonly requiredTier: TierId | null;
  readonly requiredWins: number;
  readonly currentWins: number;
}

export interface TierStats {
  solved: number;
  bestMs: number | null;
  streak: number;
}

export interface Stats {
  tiers: Record<TierId, TierStats>;
  nextLevel: Record<TierId, number>;
  solvedSinceGift: number;
  bonusHints: number;
}

const GIFT_THRESHOLD = 4;

function emptyTier(): TierStats {
  return { solved: 0, bestMs: null, streak: 0 };
}

/**
 * Returns fresh zeroed player statistics for all difficulty tiers.
 */
export function emptyStats(): Stats {
  return {
    tiers: {
      easy: emptyTier(),
      medium: emptyTier(),
      hard: emptyTier(),
      expert: emptyTier(),
      master: emptyTier(),
    },
    nextLevel: {
      easy: 0,
      medium: 0,
      hard: 0,
      expert: 0,
      master: 0,
    },
    solvedSinceGift: 0,
    bonusHints: 0,
  };
}

/**
 * Records a completed win; retried wins update solves and best time without
 * advancing streak or bonus-hint progress.
 */
export function recordWin(
  stats: Stats,
  tier: TierId,
  elapsedMs: number,
  lostLife: boolean,
  retried: boolean,
): Stats {
  const prev = stats.tiers[tier];
  const bestMs =
    prev.bestMs === null ? elapsedMs : Math.min(prev.bestMs, elapsedMs);
  const streak = retried ? prev.streak : lostLife ? 0 : prev.streak + 1;

  let solvedSinceGift = stats.solvedSinceGift;
  let bonusHints = stats.bonusHints;
  if (!retried) {
    const nextGiftCount = solvedSinceGift + 1;
    if (nextGiftCount >= GIFT_THRESHOLD) {
      solvedSinceGift = 0;
      bonusHints += 1;
    } else {
      solvedSinceGift = nextGiftCount;
    }
  }

  return {
    tiers: {
      ...stats.tiers,
      [tier]: {
        solved: prev.solved + 1,
        bestMs,
        streak,
      },
    },
    nextLevel: { ...stats.nextLevel },
    solvedSinceGift,
    bonusHints,
  };
}

/**
 * Resets the current win streak for a tier after a failed puzzle.
 */
export function recordLoss(stats: Stats, tier: TierId): Stats {
  const prev = stats.tiers[tier];
  return {
    ...stats,
    tiers: {
      ...stats.tiers,
      [tier]: {
        ...prev,
        streak: 0,
      },
    },
    nextLevel: { ...stats.nextLevel },
  };
}

/**
 * Returns the next puzzle level index for a tier and increments it in stats.
 */
export function takeLevel(
  stats: Stats,
  tier: TierId,
): { stats: Stats; level: number } {
  const level = stats.nextLevel[tier];
  return {
    level,
    stats: {
      ...stats,
      tiers: { ...stats.tiers },
      nextLevel: {
        ...stats.nextLevel,
        [tier]: level + 1,
      },
    },
  };
}

/**
 * Consumes and zeroes accumulated bonus hints, returning the granted amount.
 */
export function takeBonusHints(stats: Stats): { stats: Stats; extra: number } {
  return {
    extra: stats.bonusHints,
    stats: {
      ...stats,
      tiers: { ...stats.tiers },
      nextLevel: { ...stats.nextLevel },
      bonusHints: 0,
    },
  };
}

/**
 * Returns whether a tier is unlocked (Easy open; each higher tier unlocks at index wins in the previous tier).
 */
export function getTierUnlockStatus(
  stats: Stats,
  tier: TierId,
): TierUnlockStatus {
  const index = TIER_IDS.indexOf(tier);
  if (index <= 0) {
    return {
      unlocked: true,
      requiredTier: null,
      requiredWins: 0,
      currentWins: 0,
    };
  }
  const requiredTier = TIER_IDS[index - 1];
  const requiredWins = index;
  const currentWins = stats.tiers[requiredTier].solved;
  return {
    unlocked: currentWins >= requiredWins,
    requiredTier,
    requiredWins,
    currentWins,
  };
}

/**
 * Convenience predicate checking whether a tier can be started.
 */
export function isTierUnlocked(stats: Stats, tier: TierId): boolean {
  return getTierUnlockStatus(stats, tier).unlocked;
}
