import { create } from 'zustand';
import type { GeneratedPuzzle, TierId } from '../engine/index.ts';
import {
  type ActionEvent,
  paintCrumbs,
  placeCookie,
  toggleCrumb,
  undo as undoAction,
} from '../game/actions.ts';
import { newGame, resetGame } from '../game/core.ts';
import {
  applyHint as applyHintRule,
  type Hint,
  requestHint as requestHintRule,
} from '../game/hints.ts';
import type { Settings } from '../game/settings.ts';
import { isTierUnlocked } from '../game/stats.ts';
import { BASE_HINTS, type GameState, START_LIVES } from '../game/types.ts';
import { clearGame, loadGame, saveGame } from '../storage/gameStorage.ts';
import { getEngineClient } from './engineClient.ts';
import { useSettingsStore } from './settingsStore.ts';
import { useStatsStore } from './statsStore.ts';

export type GameView = 'home' | 'game';
export type ActionMode = 'crumb' | 'cookie';

export interface LoadingTarget {
  readonly tier: TierId;
  readonly level: number;
}

export interface GameStoreState {
  view: GameView;
  loading: boolean;
  loadingTarget: LoadingTarget | null;
  error: string | null;
  game: GameState | null;
  actionMode: ActionMode;
  hint: Hint | null;
  paused: boolean;
  lastEvent: ActionEvent | null;
}

export interface GameStore extends GameStoreState {
  boot: () => void;
  start: (tier: TierId) => Promise<void>;
  resume: () => void;
  goHome: () => void;
  retry: () => void;
  newPuzzle: () => Promise<void>;
  crumbAt: (cell: number) => void;
  cookieAt: (cell: number) => void;
  tapCell: (cell: number) => void;
  altCell: (cell: number) => void;
  paintCells: (cells: readonly number[], add: boolean) => void;
  undo: () => void;
  requestHint: () => boolean;
  applyHint: () => void;
  closeHint: () => void;
  setActionMode: (mode: ActionMode) => void;
  togglePause: () => void;
  tick: (ms: number) => void;
}

interface PrefetchEntry {
  key: string;
  controller: AbortController;
  promise: Promise<GeneratedPuzzle>;
}

const INITIAL_GAME_STATE: GameStoreState = {
  view: 'home',
  loading: false,
  loadingTarget: null,
  error: null,
  game: null,
  actionMode: 'crumb',
  hint: null,
  paused: false,
  lastEvent: null,
};

let prefetch: PrefetchEntry | null = null;
let activeStartController: AbortController | null = null;
let startSeq = 0;

function abortActiveStart(): void {
  if (activeStartController === null) return;
  const controller = activeStartController;
  activeStartController = null;
  controller.abort();
}

function isAbortError(err: unknown): boolean {
  return (
    (err instanceof Error ||
      (typeof DOMException !== 'undefined' && err instanceof DOMException)) &&
    err.name === 'AbortError'
  );
}

function toErrorMessage(err: unknown): string {
  if (err instanceof Error && err.message.length > 0) {
    return err.message;
  }
  if (typeof err === 'string' && err.length > 0) {
    return err;
  }
  return 'Failed to generate puzzle';
}

function startPrefetch(tier: TierId, level: number): void {
  if (prefetch !== null) {
    const stale = prefetch;
    prefetch = null;
    stale.controller.abort();
  }

  const key = `${tier}:${level}`;
  const controller = new AbortController();
  let promise: Promise<GeneratedPuzzle>;
  try {
    promise = getEngineClient().generate(tier, level, controller.signal);
  } catch {
    return;
  }

  const entry: PrefetchEntry = { key, controller, promise };
  prefetch = entry;

  // Attach immediately so aborted or background prefetch rejections never surface as unhandled.
  promise.catch(() => {
    if (prefetch === entry) {
      prefetch = null;
    }
  });
}

async function generateOrUsePrefetch(
  tier: TierId,
  level: number,
  signal: AbortSignal,
  seq: number,
): Promise<GeneratedPuzzle | null> {
  const cached = prefetch;
  const key = `${tier}:${level}`;

  if (cached !== null) {
    if (cached.key === key) {
      try {
        const puzzle = await cached.promise;
        if (seq !== startSeq) return null;
        if (prefetch === cached) {
          prefetch = null;
        }
        return puzzle;
      } catch {
        if (prefetch === cached) {
          prefetch = null;
        }
        if (seq !== startSeq) return null;
      }
    } else {
      prefetch = null;
      cached.controller.abort();
    }
  }

  if (seq !== startSeq) return null;
  return await getEngineClient().generate(tier, level, signal);
}

function persistTransition(
  prevStatus: GameState['status'],
  next: GameState,
): void {
  if (next.status === 'playing') {
    saveGame(next);
    return;
  }
  if (prevStatus !== 'playing') return;

  if (next.status === 'won') {
    useStatsStore
      .getState()
      .win(next.tier, next.elapsedMs, next.lives < START_LIVES, next.retried);
    clearGame();
    return;
  }

  useStatsStore.getState().loss(next.tier);
  clearGame();
}

export const useGameStore = create<GameStore>()((set, get) => {
  const runCookie = (cell: number): void => {
    const { game, paused } = get();
    if (game === null || game.status !== 'playing' || paused) return;

    const settings = useSettingsStore.getState().settings;
    const result = placeCookie(game, cell, settings);
    if (result.state === game) return;

    set({ game: result.state, hint: null, lastEvent: result.event });
    persistTransition(game.status, result.state);
  };

  const runBoardChange = (
    transform: (state: GameState, settings: Settings) => GameState,
  ): void => {
    const { game, paused } = get();
    if (game === null || game.status !== 'playing' || paused) return;

    const settings = useSettingsStore.getState().settings;
    const next = transform(game, settings);
    if (next === game) return;

    set({ game: next, hint: null, lastEvent: null });
    persistTransition(game.status, next);
  };

  return {
    ...INITIAL_GAME_STATE,

    boot: () => {
      const saved = loadGame();
      set({
        game: saved,
        view: 'home',
        loading: false,
        loadingTarget: null,
        paused: false,
        hint: null,
        lastEvent: null,
      });
    },

    start: async (tier) => {
      if (!isTierUnlocked(useStatsStore.getState().stats, tier)) {
        return;
      }
      abortActiveStart();
      const controller = new AbortController();
      activeStartController = controller;
      const seq = ++startSeq;

      const level = useStatsStore.getState().stats.nextLevel[tier];
      set({
        loading: true,
        loadingTarget: { tier, level },
        error: null,
      });

      try {
        const generated = await generateOrUsePrefetch(
          tier,
          level,
          controller.signal,
          seq,
        );
        if (generated === null || seq !== startSeq) return;

        const statsStore = useStatsStore.getState();
        statsStore.takeLevel(tier);
        const extra = statsStore.takeBonusHints();
        const game = newGame(generated, BASE_HINTS + extra);

        set({
          game,
          view: 'game',
          hint: null,
          paused: false,
          lastEvent: null,
          actionMode: 'crumb',
          loading: false,
          loadingTarget: null,
        });
        saveGame(game);
        startPrefetch(tier, level + 1);
      } catch (err) {
        if (seq !== startSeq) return;
        if (isAbortError(err)) {
          set({ loading: false, loadingTarget: null });
          return;
        }
        set({
          error: toErrorMessage(err),
          loading: false,
          loadingTarget: null,
        });
      } finally {
        if (activeStartController === controller) {
          activeStartController = null;
        }
      }
    },

    resume: () => {
      set({ view: 'game', paused: false, error: null });
    },

    goHome: () => {
      startSeq += 1;
      abortActiveStart();
      const { game } = get();
      if (game !== null && game.status === 'playing') {
        saveGame(game);
      }
      set({ view: 'home', loading: false, loadingTarget: null, error: null });
    },

    retry: () => {
      const { game } = get();
      if (game === null) return;
      const next = resetGame(game);
      set({
        game: next,
        hint: null,
        lastEvent: null,
        paused: false,
        error: null,
      });
      persistTransition(game.status, next);
    },

    newPuzzle: async () => {
      const { game } = get();
      if (game === null) return;
      await get().start(game.tier);
    },

    crumbAt: (cell) => runBoardChange((state) => toggleCrumb(state, cell)),

    cookieAt: (cell) => runCookie(cell),

    tapCell: (cell) => {
      if (get().actionMode === 'cookie') {
        runCookie(cell);
      } else {
        runBoardChange((state) => toggleCrumb(state, cell));
      }
    },

    altCell: (cell) => {
      if (get().actionMode === 'crumb') {
        runCookie(cell);
      } else {
        runBoardChange((state) => toggleCrumb(state, cell));
      }
    },

    paintCells: (cells, add) =>
      runBoardChange((state) => paintCrumbs(state, cells, add)),

    undo: () => runBoardChange((state) => undoAction(state)),

    requestHint: () => {
      const { game, paused } = get();
      if (game === null || game.status !== 'playing' || paused) return false;
      const nextHint = requestHintRule(game);
      if (nextHint === null) return false;
      set({ hint: nextHint });
      return true;
    },

    applyHint: () => {
      const { hint } = get();
      if (hint === null) return;
      runBoardChange((state, settings) => applyHintRule(state, hint, settings));
    },

    closeHint: () => {
      set({ hint: null });
    },

    setActionMode: (mode) => {
      set({ actionMode: mode });
    },

    togglePause: () => {
      const { game, paused } = get();
      if (game === null || game.status !== 'playing') return;
      set({ paused: !paused });
      saveGame(game);
    },

    tick: (ms) => {
      const { game, paused } = get();
      if (game === null || game.status !== 'playing' || paused) return;
      if (!Number.isFinite(ms) || ms <= 0) return;
      set({ game: { ...game, elapsedMs: game.elapsedMs + ms } });
    },
  };
});

/**
 * Resets module-scope request/prefetch state and store state for test isolation
 * without modifying localStorage.
 */
export function resetGameStoreForTests(): void {
  startSeq += 1;
  abortActiveStart();
  if (prefetch !== null) {
    const entry = prefetch;
    prefetch = null;
    entry.controller.abort();
  }
  useGameStore.setState({ ...INITIAL_GAME_STATE });
}
