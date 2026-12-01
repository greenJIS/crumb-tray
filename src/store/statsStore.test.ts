import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TIER_IDS } from '../engine/index.ts';
import { emptyStats } from '../game/stats.ts';
import { STORAGE_KEYS } from '../storage/envelope.ts';
import { loadStats } from '../storage/statsStorage.ts';
import { useStatsStore } from './statsStore.ts';

beforeEach(() => {
  localStorage.clear();
  useStatsStore.setState({ stats: emptyStats() });
});

describe('useStatsStore', () => {
  it('initializes with emptyStats when storage is empty', () => {
    expect(useStatsStore.getState().stats).toEqual(emptyStats());
  });

  it('records wins and losses and persists them', () => {
    useStatsStore.getState().win('easy', 12000, false, false);
    useStatsStore.getState().win('easy', 9500, false, false);

    expect(useStatsStore.getState().stats.tiers.easy).toEqual({
      solved: 2,
      bestMs: 9500,
      streak: 2,
    });
    expect(useStatsStore.getState().stats.solvedSinceGift).toBe(2);
    expect(loadStats()).toEqual(useStatsStore.getState().stats);

    useStatsStore.getState().loss('easy');
    expect(useStatsStore.getState().stats.tiers.easy.streak).toBe(0);
    expect(useStatsStore.getState().stats.tiers.easy.solved).toBe(2);
    expect(loadStats().tiers.easy.streak).toBe(0);
  });

  it('takes level and bonus hints and persists updates', () => {
    const first = useStatsStore.getState().takeLevel('medium');
    const second = useStatsStore.getState().takeLevel('medium');
    expect(first).toBe(0);
    expect(second).toBe(1);
    expect(useStatsStore.getState().stats.nextLevel.medium).toBe(2);

    for (let i = 0; i < 4; i++) {
      useStatsStore.getState().win('easy', 10000, false, false);
    }
    expect(useStatsStore.getState().stats.bonusHints).toBe(1);

    const extra = useStatsStore.getState().takeBonusHints();
    expect(extra).toBe(1);
    expect(useStatsStore.getState().stats.bonusHints).toBe(0);
    expect(useStatsStore.getState().takeBonusHints()).toBe(0);
    expect(loadStats()).toEqual(useStatsStore.getState().stats);
  });

  it('survives re-creating the store from storage', async () => {
    useStatsStore.getState().takeLevel('hard');
    useStatsStore.getState().win('hard', 18000, false, false);

    vi.resetModules();
    const { useStatsStore: reloadedStore } = await import('./statsStore.ts');

    expect(reloadedStore.getState().stats.nextLevel.hard).toBe(1);
    expect(reloadedStore.getState().stats.tiers.hard).toEqual({
      solved: 1,
      bestMs: 18000,
      streak: 1,
    });
  });

  it('reset replaces everything with emptyStats including nextLevel and persists', async () => {
    for (const tier of TIER_IDS) {
      useStatsStore.getState().takeLevel(tier);
      useStatsStore.getState().win(tier, 10000, false, false);
    }
    expect(useStatsStore.getState().stats.bonusHints).toBe(1);
    expect(localStorage.getItem(STORAGE_KEYS.stats)).not.toBeNull();

    useStatsStore.getState().reset();

    expect(useStatsStore.getState().stats).toEqual(emptyStats());
    expect(loadStats()).toEqual(emptyStats());

    vi.resetModules();
    const { useStatsStore: reloadedStore } = await import('./statsStore.ts');
    expect(reloadedStore.getState().stats).toEqual(emptyStats());
  });
});
