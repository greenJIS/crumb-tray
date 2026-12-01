import { create } from 'zustand';
import type { TierId } from '../engine/index.ts';
import {
  emptyStats,
  recordLoss,
  recordWin,
  type Stats,
  takeBonusHints as consumeBonusHints,
  takeLevel as consumeLevel,
} from '../game/stats.ts';
import { loadStats, saveStats } from '../storage/statsStorage.ts';

export interface StatsStore {
  stats: Stats;
  win: (
    tier: TierId,
    elapsedMs: number,
    lostLife: boolean,
    retried: boolean,
  ) => void;
  loss: (tier: TierId) => void;
  takeLevel: (tier: TierId) => number;
  takeBonusHints: () => number;
  reset: () => void;
}

export const useStatsStore = create<StatsStore>()((set, get) => ({
  stats: loadStats(),
  win: (tier, elapsedMs, lostLife, retried) => {
    const next = recordWin(get().stats, tier, elapsedMs, lostLife, retried);
    saveStats(next);
    set({ stats: next });
  },
  loss: (tier) => {
    const next = recordLoss(get().stats, tier);
    saveStats(next);
    set({ stats: next });
  },
  takeLevel: (tier) => {
    const { stats: next, level } = consumeLevel(get().stats, tier);
    saveStats(next);
    set({ stats: next });
    return level;
  },
  takeBonusHints: () => {
    const { stats: next, extra } = consumeBonusHints(get().stats);
    saveStats(next);
    set({ stats: next });
    return extra;
  },
  reset: () => {
    const next = emptyStats();
    saveStats(next);
    set({ stats: next });
  },
}));
