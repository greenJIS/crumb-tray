import { describe, expect, it } from 'vitest';
import { TIER_IDS } from '../engine/index.ts';
import {
  emptyStats,
  getTierUnlockStatus,
  isTierUnlocked,
  recordLoss,
  recordWin,
  takeBonusHints,
  takeLevel,
} from './stats.ts';

describe('emptyStats', () => {
  it('initializes every tier to zeros and null bestMs', () => {
    const stats = emptyStats();

    expect(stats.solvedSinceGift).toBe(0);
    expect(stats.bonusHints).toBe(0);
    for (const tier of TIER_IDS) {
      expect(stats.tiers[tier]).toEqual({
        solved: 0,
        bestMs: null,
        streak: 0,
      });
      expect(stats.nextLevel[tier]).toBe(0);
    }
  });
});

describe('recordWin', () => {
  it('raises streak and solved when no life was lost', () => {
    const initial = emptyStats();
    const afterOne = recordWin(initial, 'easy', 12000, false, false);
    const afterTwo = recordWin(afterOne, 'easy', 15000, false, false);

    expect(afterOne.tiers.easy).toEqual({
      solved: 1,
      bestMs: 12000,
      streak: 1,
    });
    expect(afterOne.solvedSinceGift).toBe(1);
    expect(afterTwo.tiers.easy).toEqual({
      solved: 2,
      bestMs: 12000,
      streak: 2,
    });
    expect(afterTwo.solvedSinceGift).toBe(2);
    expect(initial.tiers.easy.solved).toBe(0);
  });

  it('sets streak to 0 when a life was lost', () => {
    const withStreak = recordWin(emptyStats(), 'medium', 20000, false, false);
    const afterLostLife = recordWin(withStreak, 'medium', 18000, true, false);

    expect(afterLostLife.tiers.medium).toEqual({
      solved: 2,
      bestMs: 18000,
      streak: 0,
    });
    expect(afterLostLife.solvedSinceGift).toBe(2);
  });

  it('keeps the smaller time in bestMs', () => {
    const first = recordWin(emptyStats(), 'hard', 30000, false, false);
    const faster = recordWin(first, 'hard', 19000, false, false);
    const slower = recordWin(faster, 'hard', 25000, false, false);

    expect(first.tiers.hard.bestMs).toBe(30000);
    expect(faster.tiers.hard.bestMs).toBe(19000);
    expect(slower.tiers.hard.bestMs).toBe(19000);
  });

  it('resets solvedSinceGift to 0 and increments bonusHints on the 4th win', () => {
    let stats = emptyStats();
    stats = recordWin(stats, 'easy', 10000, false, false);
    stats = recordWin(stats, 'easy', 10000, false, false);
    stats = recordWin(stats, 'medium', 10000, false, false);
    expect(stats.solvedSinceGift).toBe(3);
    expect(stats.bonusHints).toBe(0);

    stats = recordWin(stats, 'hard', 10000, false, false);
    expect(stats.solvedSinceGift).toBe(0);
    expect(stats.bonusHints).toBe(1);
  });

  it('raises solved and can lower bestMs on retried win without changing streak or solvedSinceGift', () => {
    let stats = recordWin(emptyStats(), 'easy', 20000, false, false);
    stats = recordWin(stats, 'easy', 20000, false, false);
    expect(stats.tiers.easy.streak).toBe(2);
    expect(stats.solvedSinceGift).toBe(2);

    const retriedWin = recordWin(stats, 'easy', 11000, false, true);
    expect(retriedWin.tiers.easy).toEqual({
      solved: 3,
      bestMs: 11000,
      streak: 2,
    });
    expect(retriedWin.solvedSinceGift).toBe(2);
    expect(retriedWin.bonusHints).toBe(0);

    const nearGift = recordWin(
      recordWin(emptyStats(), 'easy', 10000, false, false),
      'easy',
      10000,
      false,
      false,
    );
    const threeWins = recordWin(nearGift, 'easy', 10000, false, false);
    const retriedFourth = recordWin(threeWins, 'easy', 9000, false, true);
    expect(retriedFourth.solvedSinceGift).toBe(3);
    expect(retriedFourth.bonusHints).toBe(0);
  });
});

describe('recordLoss', () => {
  it('zeroes only the specified tier streak', () => {
    let stats = emptyStats();
    stats = recordWin(stats, 'easy', 10000, false, false);
    stats = recordWin(stats, 'medium', 20000, false, false);

    const afterLoss = recordLoss(stats, 'easy');
    expect(afterLoss.tiers.easy).toEqual({
      solved: 1,
      bestMs: 10000,
      streak: 0,
    });
    expect(afterLoss.tiers.medium).toEqual({
      solved: 1,
      bestMs: 20000,
      streak: 1,
    });
    expect(stats.tiers.easy.streak).toBe(1);
  });
});

describe('takeLevel', () => {
  it('returns 0 then 1 for the same tier and leaves other tiers unchanged', () => {
    const initial = emptyStats();
    const first = takeLevel(initial, 'easy');
    expect(first.level).toBe(0);
    expect(first.stats.nextLevel.easy).toBe(1);
    expect(first.stats.nextLevel.medium).toBe(0);

    const second = takeLevel(first.stats, 'easy');
    expect(second.level).toBe(1);
    expect(second.stats.nextLevel.easy).toBe(2);
    expect(second.stats.nextLevel.medium).toBe(0);
    expect(initial.nextLevel.easy).toBe(0);
  });
});

describe('takeBonusHints', () => {
  it('returns bonusHints once and resets it to 0', () => {
    let stats = emptyStats();
    for (let i = 0; i < 4; i++) {
      stats = recordWin(stats, 'easy', 10000, false, false);
    }
    expect(stats.bonusHints).toBe(1);

    const firstTake = takeBonusHints(stats);
    expect(firstTake.extra).toBe(1);
    expect(firstTake.stats.bonusHints).toBe(0);

    const secondTake = takeBonusHints(firstTake.stats);
    expect(secondTake.extra).toBe(0);
    expect(secondTake.stats.bonusHints).toBe(0);
    expect(stats.bonusHints).toBe(1);
  });
});

describe('tier progression unlocks', () => {
  it('unlocks tiers sequentially (1 Easy, 2 Medium, 3 Hard, 4 Expert)', () => {
    let stats = emptyStats();
    expect(isTierUnlocked(stats, 'easy')).toBe(true);
    expect(isTierUnlocked(stats, 'medium')).toBe(false);
    expect(isTierUnlocked(stats, 'hard')).toBe(false);
    expect(isTierUnlocked(stats, 'expert')).toBe(false);
    expect(isTierUnlocked(stats, 'master')).toBe(false);
    expect(getTierUnlockStatus(stats, 'medium')).toEqual({
      unlocked: false,
      requiredTier: 'easy',
      requiredWins: 1,
      currentWins: 0,
    });

    stats = recordWin(stats, 'easy', 1000, false, false);
    expect(isTierUnlocked(stats, 'medium')).toBe(true);
    expect(isTierUnlocked(stats, 'hard')).toBe(false);

    stats = recordWin(stats, 'medium', 1000, false, false);
    expect(isTierUnlocked(stats, 'hard')).toBe(false);
    expect(getTierUnlockStatus(stats, 'hard').currentWins).toBe(1);

    stats = recordWin(stats, 'medium', 1000, false, true);
    expect(isTierUnlocked(stats, 'hard')).toBe(true);

    for (let i = 0; i < 3; i++) {
      stats = recordWin(stats, 'hard', 1000, false, false);
    }
    expect(isTierUnlocked(stats, 'expert')).toBe(true);
    expect(isTierUnlocked(stats, 'master')).toBe(false);

    for (let i = 0; i < 4; i++) {
      stats = recordWin(stats, 'expert', 1000, false, false);
    }
    expect(isTierUnlocked(stats, 'master')).toBe(true);
  });
});
