import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  type GeneratedPuzzle,
  generatePuzzle,
  type TierId,
} from '../engine/index.ts';
import { DEFAULT_SETTINGS } from '../game/settings.ts';
import { emptyStats } from '../game/stats.ts';
import { solutionCells, wrongCell } from '../game/testing.ts';
import { BASE_HINTS, type GameState, START_LIVES } from '../game/types.ts';
import { STORAGE_KEYS } from '../storage/envelope.ts';
import { loadGame } from '../storage/gameStorage.ts';
import {
  type EngineClient,
  getEngineClient,
  setEngineClient,
} from './engineClient.ts';
import { resetGameStoreForTests, useGameStore } from './gameStore.ts';
import { useSettingsStore } from './settingsStore.ts';
import { useStatsStore } from './statsStore.ts';

const initialEngineClient = getEngineClient();
const puzzleCache = new Map<string, GeneratedPuzzle>();

function puzzleFor(tier: TierId, n: number): GeneratedPuzzle {
  const key = `${tier}:${n}`;
  let cached = puzzleCache.get(key);
  if (cached === undefined) {
    cached = generatePuzzle(tier, n);
    puzzleCache.set(key, cached);
  }
  return cached;
}

interface GenerateCall {
  tier: TierId;
  n: number;
  signal: AbortSignal;
}

function createFakeClient(): {
  client: EngineClient;
  calls: GenerateCall[];
  callsFor: (tier: TierId, n: number) => number;
} {
  const calls: GenerateCall[] = [];
  const client: EngineClient = {
    generate: (tier, n, signal) => {
      calls.push({ tier, n, signal });
      return Promise.resolve(puzzleFor(tier, n));
    },
  };
  return {
    client,
    calls,
    callsFor: (tier, n) =>
      calls.filter((call) => call.tier === tier && call.n === n).length,
  };
}

interface Deferred<T> {
  promise: Promise<T>;
  resolve: (value: T) => void;
  reject: (reason: unknown) => void;
}

function createDeferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

async function flushMicrotasks(): Promise<void> {
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
}

function requireGame(): GameState {
  const game = useGameStore.getState().game;
  if (game === null) throw new Error('Expected active game');
  return game;
}

function solveCurrentGame(): void {
  const game = requireGame();
  for (const cell of solutionCells(game.puzzle)) {
    if (useGameStore.getState().game?.cells[cell] !== 'cookie') {
      useGameStore.getState().cookieAt(cell);
    }
  }
}

beforeEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
  resetGameStoreForTests();
  useSettingsStore.setState({ settings: { ...DEFAULT_SETTINGS } });
  useStatsStore.setState({ stats: emptyStats() });
  setEngineClient(createFakeClient().client);
});

describe('useGameStore', () => {
  it('default engine client delegates to generateAsync with AbortSignal', async () => {
    const controller = new AbortController();
    const generated = await initialEngineClient.generate(
      'easy',
      0,
      controller.signal,
    );
    expect(generated.puzzle).toEqual(puzzleFor('easy', 0).puzzle);
  });

  it('start("easy") sets view, puzzle, increments nextLevel, saves game, and consumes bonusHints', async () => {
    const initialStats = emptyStats();
    initialStats.bonusHints = 2;
    useStatsStore.setState({ stats: initialStats });

    await useGameStore.getState().start('easy');

    const state = useGameStore.getState();
    expect(state.view).toBe('game');
    expect(state.loading).toBe(false);
    expect(state.loadingTarget).toBeNull();
    expect(state.error).toBeNull();
    expect(state.paused).toBe(false);
    expect(state.hint).toBeNull();
    expect(state.lastEvent).toBeNull();
    expect(state.actionMode).toBe('crumb');
    expect(state.game?.tier).toBe('easy');
    expect(state.game?.level).toBe(0);
    expect(state.game?.hintsLeft).toBe(BASE_HINTS + 2);
    expect(state.game?.initialHints).toBe(BASE_HINTS + 2);

    expect(useStatsStore.getState().stats.nextLevel.easy).toBe(1);
    expect(useStatsStore.getState().stats.bonusHints).toBe(0);
    expect(loadGame()).toEqual(state.game);
  });

  it('keeps only the second game when two starts race and the first resolves last', async () => {
    const initialStats = emptyStats();
    initialStats.tiers.easy.solved = 1;
    initialStats.bonusHints = 1;
    useStatsStore.setState({ stats: initialStats });

    const firstDeferred = createDeferred<GeneratedPuzzle>();
    const secondDeferred = createDeferred<GeneratedPuzzle>();
    const signals: AbortSignal[] = [];

    setEngineClient({
      generate: (tier, _n, signal) => {
        signals.push(signal);
        if (tier === 'easy') return firstDeferred.promise;
        return secondDeferred.promise;
      },
    });

    const firstStart = useGameStore.getState().start('easy');
    expect(useGameStore.getState().loadingTarget).toEqual({
      tier: 'easy',
      level: 0,
    });
    const secondStart = useGameStore.getState().start('medium');
    expect(useGameStore.getState().loadingTarget).toEqual({
      tier: 'medium',
      level: 0,
    });

    expect(signals).toHaveLength(2);
    expect(signals[0].aborted).toBe(true);
    expect(signals[1].aborted).toBe(false);

    secondDeferred.resolve(puzzleFor('medium', 0));
    await secondStart;

    firstDeferred.resolve(puzzleFor('easy', 0));
    await firstStart;

    const state = useGameStore.getState();
    expect(state.view).toBe('game');
    expect(state.loading).toBe(false);
    expect(state.loadingTarget).toBeNull();
    expect(state.error).toBeNull();
    expect(state.game?.tier).toBe('medium');
    expect(state.game?.level).toBe(0);
    expect(state.game?.hintsLeft).toBe(BASE_HINTS + 1);
    expect(useStatsStore.getState().stats.nextLevel.easy).toBe(0);
    expect(useStatsStore.getState().stats.nextLevel.medium).toBe(1);
    expect(useStatsStore.getState().stats.bonusHints).toBe(0);
  });

  it('sets error, leaves view at home with loading false, and preserves level and bonusHints on rejection', async () => {
    const initialStats = emptyStats();
    initialStats.nextLevel.easy = 4;
    initialStats.bonusHints = 2;
    useStatsStore.setState({ stats: initialStats });

    setEngineClient({
      generate: () => Promise.reject(new Error('generation failed')),
    });

    await useGameStore.getState().start('easy');

    const state = useGameStore.getState();
    expect(state.error).toBe('generation failed');
    expect(state.loading).toBe(false);
    expect(state.view).toBe('home');
    expect(state.game).toBeNull();
    expect(useStatsStore.getState().stats.nextLevel.easy).toBe(4);
    expect(useStatsStore.getState().stats.bonusHints).toBe(2);
    expect(loadGame()).toBeNull();
  });

  it('leaves error null and stats unchanged when start rejects with AbortError', async () => {
    const initialStats = emptyStats();
    initialStats.nextLevel.easy = 3;
    initialStats.bonusHints = 1;
    useStatsStore.setState({ stats: initialStats });

    setEngineClient({
      generate: () => Promise.reject(new DOMException('Aborted', 'AbortError')),
    });

    await useGameStore.getState().start('easy');

    expect(useGameStore.getState().error).toBeNull();
    expect(useGameStore.getState().loading).toBe(false);
    expect(useGameStore.getState().view).toBe('home');
    expect(useGameStore.getState().game).toBeNull();
    expect(useStatsStore.getState().stats.nextLevel.easy).toBe(3);
    expect(useStatsStore.getState().stats.bonusHints).toBe(1);

    const abortError = new Error('Aborted');
    abortError.name = 'AbortError';
    setEngineClient({
      generate: () => Promise.reject(abortError),
    });

    await useGameStore.getState().start('easy');

    expect(useGameStore.getState().error).toBeNull();
    expect(useGameStore.getState().loading).toBe(false);
    expect(useStatsStore.getState().stats.nextLevel.easy).toBe(3);
    expect(useStatsStore.getState().stats.bonusHints).toBe(1);
  });

  it('boot restores a saved playing game on home view and ignores a corrupt save', async () => {
    await useGameStore.getState().start('easy');
    const saved = useGameStore.getState().game;
    expect(saved).not.toBeNull();

    resetGameStoreForTests();
    useGameStore.setState({ paused: true });
    useGameStore.getState().boot();

    expect(useGameStore.getState().game).toEqual(saved);
    expect(useGameStore.getState().view).toBe('home');
    expect(useGameStore.getState().paused).toBe(false);

    resetGameStoreForTests();
    localStorage.setItem(STORAGE_KEYS.game, '{corrupt-json');
    useGameStore.getState().boot();

    expect(useGameStore.getState().game).toBeNull();
    expect(useGameStore.getState().view).toBe('home');
    expect(useGameStore.getState().paused).toBe(false);
  });

  it('resume enters game view unpaused and goHome aborts in-flight generation', async () => {
    const initialStats = emptyStats();
    initialStats.tiers.easy.solved = 1;
    initialStats.bonusHints = 2;
    useStatsStore.setState({ stats: initialStats });

    await useGameStore.getState().start('easy');
    useGameStore.getState().togglePause();
    expect(useGameStore.getState().paused).toBe(true);

    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem');
    useGameStore.getState().goHome();
    expect(useGameStore.getState().view).toBe('home');
    expect(useGameStore.getState().game).not.toBeNull();
    expect(setItemSpy).toHaveBeenCalled();

    useGameStore.getState().resume();
    expect(useGameStore.getState().view).toBe('game');
    expect(useGameStore.getState().paused).toBe(false);

    const resolveDeferred = createDeferred<GeneratedPuzzle>();
    let abortedOnResolvePath = false;
    setEngineClient({
      generate: (_tier, _n, signal) => {
        signal.addEventListener('abort', () => {
          abortedOnResolvePath = true;
        });
        return resolveDeferred.promise;
      },
    });

    const pendingResolveStart = useGameStore.getState().start('medium');
    useGameStore.getState().goHome();
    expect(abortedOnResolvePath).toBe(true);
    expect(useGameStore.getState().view).toBe('home');
    expect(useGameStore.getState().loading).toBe(false);
    expect(useGameStore.getState().error).toBeNull();

    resolveDeferred.resolve(puzzleFor('medium', 0));
    await pendingResolveStart;
    expect(useGameStore.getState().view).toBe('home');
    expect(useGameStore.getState().loading).toBe(false);
    expect(useGameStore.getState().error).toBeNull();
    expect(useGameStore.getState().game?.tier).toBe('easy');
    expect(useStatsStore.getState().stats.nextLevel.medium).toBe(0);
    expect(useStatsStore.getState().stats.bonusHints).toBe(0);

    const statsBeforeRejectStart = emptyStats();
    statsBeforeRejectStart.tiers.easy.solved = 1;
    statsBeforeRejectStart.tiers.medium.solved = 2;
    statsBeforeRejectStart.bonusHints = 2;
    useStatsStore.setState({ stats: statsBeforeRejectStart });

    const rejectDeferred = createDeferred<GeneratedPuzzle>();
    let abortedOnRejectPath = false;
    setEngineClient({
      generate: (_tier, _n, signal) => {
        signal.addEventListener('abort', () => {
          abortedOnRejectPath = true;
        });
        return rejectDeferred.promise;
      },
    });

    const pendingRejectStart = useGameStore.getState().start('hard');
    useGameStore.getState().goHome();
    expect(abortedOnRejectPath).toBe(true);
    expect(useGameStore.getState().view).toBe('home');
    expect(useGameStore.getState().loading).toBe(false);
    expect(useGameStore.getState().error).toBeNull();

    rejectDeferred.reject(new Error('late generation failure'));
    await pendingRejectStart;
    expect(useGameStore.getState().view).toBe('home');
    expect(useGameStore.getState().loading).toBe(false);
    expect(useGameStore.getState().error).toBeNull();
    expect(useGameStore.getState().game?.tier).toBe('easy');
    expect(useStatsStore.getState().stats.nextLevel.hard).toBe(0);
    expect(useStatsStore.getState().stats.bonusHints).toBe(2);
  });

  it('goHome, retry, and resume clear stale error', async () => {
    setEngineClient({
      generate: (tier, n) => {
        if (n >= 1) {
          return Promise.reject(new Error('Generation failed'));
        }
        return Promise.resolve(puzzleFor(tier, n));
      },
    });

    await useGameStore.getState().start('easy');

    await useGameStore.getState().newPuzzle();
    expect(useGameStore.getState().error).toBe('Generation failed');

    useGameStore.getState().goHome();
    expect(useGameStore.getState().view).toBe('home');
    expect(useGameStore.getState().error).toBeNull();

    useGameStore.getState().resume();
    useGameStore.getState().togglePause();
    await useGameStore.getState().newPuzzle();
    expect(useGameStore.getState().error).toBe('Generation failed');

    useGameStore.getState().resume();
    expect(useGameStore.getState().view).toBe('game');
    expect(useGameStore.getState().paused).toBe(false);
    expect(useGameStore.getState().error).toBeNull();

    useGameStore.getState().togglePause();
    await useGameStore.getState().newPuzzle();
    expect(useGameStore.getState().error).toBe('Generation failed');

    useGameStore.getState().retry();
    expect(useGameStore.getState().paused).toBe(false);
    expect(useGameStore.getState().game?.retried).toBe(true);
    expect(useGameStore.getState().error).toBeNull();
  });

  it('tapCell and altCell follow actionMode and set wrong lastEvent on bad cookie', async () => {
    await useGameStore.getState().start('easy');
    const puzzle = requireGame().puzzle;
    const sol = solutionCells(puzzle);
    const badRow1 = wrongCell(puzzle, 1);
    const badRow2 = wrongCell(puzzle, 2);

    useGameStore.getState().tapCell(badRow1);
    expect(useGameStore.getState().game?.cells[badRow1]).toBe('crumb');
    expect(useGameStore.getState().lastEvent).toBeNull();

    useGameStore.getState().altCell(badRow1);
    expect(useGameStore.getState().game?.cells[badRow1]).toBe('locked');
    expect(useGameStore.getState().lastEvent?.kind).toBe('wrong');

    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem');
    useGameStore.getState().setActionMode('cookie');
    expect(useGameStore.getState().actionMode).toBe('cookie');
    expect(setItemSpy).not.toHaveBeenCalled();

    useGameStore.getState().tapCell(badRow2);
    expect(useGameStore.getState().game?.cells[badRow2]).toBe('locked');
    expect(useGameStore.getState().lastEvent?.kind).toBe('wrong');

    useGameStore.getState().tapCell(sol[0]);
    expect(useGameStore.getState().game?.cells[sol[0]]).toBe('cookie');
    expect(useGameStore.getState().lastEvent).toEqual({ kind: 'ok' });

    const emptyCell = requireGame().cells.findIndex((c) => c === 'empty');
    useGameStore.getState().altCell(emptyCell);
    expect(useGameStore.getState().game?.cells[emptyCell]).toBe('crumb');
    expect(useGameStore.getState().lastEvent).toBeNull();
  });

  it('records one win and clears saved game on solve without saving on later actions', async () => {
    await useGameStore.getState().start('easy');
    useGameStore.getState().tick(5000);

    solveCurrentGame();

    expect(useGameStore.getState().game?.status).toBe('won');
    expect(useStatsStore.getState().stats.tiers.easy).toEqual({
      solved: 1,
      bestMs: 5000,
      streak: 1,
    });
    expect(loadGame()).toBeNull();
    expect(localStorage.getItem(STORAGE_KEYS.game)).toBeNull();

    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem');
    useGameStore.getState().cookieAt(0);
    useGameStore.getState().crumbAt(0);
    useGameStore.getState().undo();
    useGameStore.getState().togglePause();
    useGameStore.getState().tick(1000);
    useGameStore.getState().goHome();

    expect(useStatsStore.getState().stats.tiers.easy.solved).toBe(1);
    expect(setItemSpy).not.toHaveBeenCalled();
    expect(localStorage.getItem(STORAGE_KEYS.game)).toBeNull();
  });

  it('records one loss and clears saved game after three wrong cookies', async () => {
    useStatsStore.getState().win('easy', 4000, false, false);
    expect(useStatsStore.getState().stats.tiers.easy.streak).toBe(1);

    await useGameStore.getState().start('easy');
    const puzzle = requireGame().puzzle;

    for (let row = 0; row < START_LIVES; row++) {
      useGameStore.getState().cookieAt(wrongCell(puzzle, row));
    }

    expect(useGameStore.getState().game?.status).toBe('failed');
    expect(useGameStore.getState().game?.lives).toBe(0);
    expect(useStatsStore.getState().stats.tiers.easy.streak).toBe(0);
    expect(loadGame()).toBeNull();

    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem');
    useGameStore.getState().cookieAt(wrongCell(puzzle, 3));
    expect(setItemSpy).not.toHaveBeenCalled();
  });

  it('retry restores lives and hints, saves the game, and a win passes retried: true', async () => {
    useStatsStore.getState().win('easy', 8000, false, false);
    expect(useStatsStore.getState().stats.tiers.easy.streak).toBe(1);
    expect(useStatsStore.getState().stats.solvedSinceGift).toBe(1);

    await useGameStore.getState().start('easy');
    const puzzle = requireGame().puzzle;
    useGameStore.getState().cookieAt(wrongCell(puzzle, 0));
    expect(useGameStore.getState().game?.lives).toBe(START_LIVES - 1);
    expect(useGameStore.getState().requestHint()).toBe(true);
    useGameStore.getState().applyHint();
    expect(useGameStore.getState().game?.hintsLeft).toBe(BASE_HINTS - 1);
    expect(useGameStore.getState().requestHint()).toBe(true);
    useGameStore.getState().togglePause();

    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem');
    useGameStore.getState().retry();

    const retriedState = useGameStore.getState();
    expect(retriedState.paused).toBe(false);
    expect(retriedState.hint).toBeNull();
    expect(retriedState.lastEvent).toBeNull();
    expect(retriedState.game?.lives).toBe(START_LIVES);
    expect(retriedState.game?.hintsLeft).toBe(BASE_HINTS);
    expect(retriedState.game?.retried).toBe(true);
    expect(setItemSpy).toHaveBeenCalled();
    expect(loadGame()).toEqual(retriedState.game);

    solveCurrentGame();
    expect(useGameStore.getState().game?.status).toBe('won');
    expect(useStatsStore.getState().stats.tiers.easy.solved).toBe(2);
    expect(useStatsStore.getState().stats.tiers.easy.streak).toBe(1);
    expect(useStatsStore.getState().stats.solvedSinceGift).toBe(1);
  });

  it('ignores actions when paused, preserves hint/lastEvent on no-op taps, and togglePause unpauses', async () => {
    await useGameStore.getState().start('easy');
    const sol = solutionCells(requireGame().puzzle);
    useGameStore.getState().cookieAt(sol[0]);
    expect(useGameStore.getState().requestHint()).toBe(true);

    const beforePauseGame = useGameStore.getState().game;
    const beforeHint = useGameStore.getState().hint;
    const beforeEvent = useGameStore.getState().lastEvent;

    useGameStore.getState().togglePause();
    expect(useGameStore.getState().paused).toBe(true);

    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem');
    useGameStore.getState().crumbAt(sol[1]);
    useGameStore.getState().cookieAt(sol[1]);
    useGameStore.getState().tapCell(sol[1]);
    useGameStore.getState().altCell(sol[1]);
    useGameStore.getState().paintCells([sol[1]], true);
    useGameStore.getState().undo();
    useGameStore.getState().applyHint();
    expect(useGameStore.getState().requestHint()).toBe(false);

    expect(useGameStore.getState().game).toBe(beforePauseGame);
    expect(useGameStore.getState().hint).toBe(beforeHint);
    expect(useGameStore.getState().lastEvent).toBe(beforeEvent);
    expect(setItemSpy).not.toHaveBeenCalled();

    useGameStore.getState().togglePause();
    expect(useGameStore.getState().paused).toBe(false);
    expect(setItemSpy).toHaveBeenCalledTimes(1);

    setItemSpy.mockClear();
    const beforeNoopGame = useGameStore.getState().game;
    useGameStore.getState().crumbAt(sol[0]);
    expect(useGameStore.getState().game).toBe(beforeNoopGame);
    expect(useGameStore.getState().hint).toBe(beforeHint);
    expect(useGameStore.getState().lastEvent).toBe(beforeEvent);
    expect(setItemSpy).not.toHaveBeenCalled();
  });

  it('tick respects paused and playing status and never saves or clears', async () => {
    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem');
    const removeItemSpy = vi.spyOn(Storage.prototype, 'removeItem');

    useGameStore.getState().tick(500);
    expect(useGameStore.getState().game).toBeNull();
    expect(setItemSpy).not.toHaveBeenCalled();
    expect(removeItemSpy).not.toHaveBeenCalled();

    await useGameStore.getState().start('easy');
    setItemSpy.mockClear();
    removeItemSpy.mockClear();

    useGameStore.getState().tick(1250);
    expect(useGameStore.getState().game?.elapsedMs).toBe(1250);
    expect(setItemSpy).not.toHaveBeenCalled();
    expect(removeItemSpy).not.toHaveBeenCalled();

    useGameStore.getState().togglePause();
    setItemSpy.mockClear();
    removeItemSpy.mockClear();
    useGameStore.getState().tick(2000);
    expect(useGameStore.getState().game?.elapsedMs).toBe(1250);
    expect(setItemSpy).not.toHaveBeenCalled();
    expect(removeItemSpy).not.toHaveBeenCalled();

    useGameStore.getState().togglePause();
    solveCurrentGame();
    setItemSpy.mockClear();
    removeItemSpy.mockClear();
    useGameStore.getState().tick(3000);
    expect(useGameStore.getState().game?.elapsedMs).toBe(1250);
    expect(setItemSpy).not.toHaveBeenCalled();
    expect(removeItemSpy).not.toHaveBeenCalled();
  });

  it('newPuzzle does nothing when game is null and starts next level of current tier otherwise', async () => {
    const fake = createFakeClient();
    setEngineClient(fake.client);

    await useGameStore.getState().newPuzzle();
    expect(fake.calls).toHaveLength(0);
    expect(useGameStore.getState().game).toBeNull();

    await useGameStore.getState().start('easy');
    expect(useGameStore.getState().game?.level).toBe(0);

    await useGameStore.getState().newPuzzle();
    expect(useGameStore.getState().game?.tier).toBe('easy');
    expect(useGameStore.getState().game?.level).toBe(1);
  });

  it('prefetches level + 1 on start, consumes it on next start, and prefetches level + 2', async () => {
    const fake = createFakeClient();
    setEngineClient(fake.client);

    await useGameStore.getState().start('easy');
    expect(fake.callsFor('easy', 0)).toBe(1);
    expect(fake.callsFor('easy', 1)).toBe(1);

    await useGameStore.getState().start('easy');
    expect(useGameStore.getState().game?.level).toBe(1);
    expect(fake.callsFor('easy', 1)).toBe(1);
    expect(fake.callsFor('easy', 2)).toBe(1);
  });

  it('evicts a rejected prefetch without setting error and generates on demand at next start', async () => {
    let easyOneAttempts = 0;
    const prefetchDeferred = createDeferred<GeneratedPuzzle>();

    setEngineClient({
      generate: (tier, n) => {
        if (tier === 'easy' && n === 1) {
          easyOneAttempts++;
          if (easyOneAttempts === 1) return prefetchDeferred.promise;
        }
        return Promise.resolve(puzzleFor(tier, n));
      },
    });

    await useGameStore.getState().start('easy');
    expect(easyOneAttempts).toBe(1);

    prefetchDeferred.reject(new Error('prefetch exploded'));
    await flushMicrotasks();

    expect(useGameStore.getState().error).toBeNull();

    await useGameStore.getState().start('easy');
    expect(easyOneAttempts).toBe(2);
    expect(useGameStore.getState().game?.level).toBe(1);
    expect(useGameStore.getState().error).toBeNull();
  });

  it('leaves no unhandled rejection when aborting a start while a prefetch is pending', async () => {
    const unhandled: unknown[] = [];
    const onUnhandled = (reason: unknown): void => {
      unhandled.push(reason);
    };
    process.on('unhandledRejection', onUnhandled);

    try {
      const unlockedStats = emptyStats();
      unlockedStats.tiers.easy.solved = 1;
      unlockedStats.tiers.medium.solved = 2;
      useStatsStore.setState({ stats: unlockedStats });

      const deferredByKey = new Map<string, Deferred<GeneratedPuzzle>>();
      const signalsByKey = new Map<string, AbortSignal>();

      setEngineClient({
        generate: (tier, n, signal) => {
          const key = `${tier}:${n}`;
          signalsByKey.set(key, signal);
          if (n === 0 && tier === 'easy') {
            return Promise.resolve(puzzleFor(tier, n));
          }
          const deferred = createDeferred<GeneratedPuzzle>();
          deferredByKey.set(key, deferred);
          signal.addEventListener(
            'abort',
            () => {
              for (const [k, d] of deferredByKey) {
                d.reject(new DOMException('Aborted', 'AbortError'));
                deferredByKey.delete(k);
              }
            },
            { once: true },
          );
          return deferred.promise;
        },
      });

      await useGameStore.getState().start('easy');
      expect(deferredByKey.has('easy:1')).toBe(true);

      const mediumStart = useGameStore.getState().start('medium');
      expect(signalsByKey.get('easy:1')?.aborted).toBe(true);

      setEngineClient({
        generate: (tier, n) => Promise.resolve(puzzleFor(tier, n)),
      });
      const hardStart = useGameStore.getState().start('hard');

      await Promise.all([mediumStart, hardStart]);
      await flushMicrotasks();

      expect(unhandled).toEqual([]);
      expect(useGameStore.getState().game?.tier).toBe('hard');
    } finally {
      process.off('unhandledRejection', onUnhandled);
    }
  });

  it('recovers on demand when an in-flight prefetch rejects during an aborted start race', async () => {
    const unhandled: unknown[] = [];
    const onUnhandled = (reason: unknown): void => {
      unhandled.push(reason);
    };
    process.on('unhandledRejection', onUnhandled);

    try {
      let easyOneAttempts = 0;
      const prefetchDeferred = createDeferred<GeneratedPuzzle>();

      setEngineClient({
        generate: (tier, n, signal) => {
          if (tier === 'easy' && n === 1) {
            easyOneAttempts++;
            if (easyOneAttempts === 1) {
              signal.addEventListener(
                'abort',
                () => {
                  prefetchDeferred.reject(
                    new DOMException('Aborted', 'AbortError'),
                  );
                },
                { once: true },
              );
              return prefetchDeferred.promise;
            }
          }
          return Promise.resolve(puzzleFor(tier, n));
        },
      });

      await useGameStore.getState().start('easy');
      expect(easyOneAttempts).toBe(1);

      const firstEasy = useGameStore.getState().start('easy');
      prefetchDeferred.reject(new DOMException('Worker reset', 'AbortError'));
      const secondEasy = useGameStore.getState().start('easy');

      await Promise.all([firstEasy, secondEasy]);
      await flushMicrotasks();

      expect(unhandled).toEqual([]);
      expect(useGameStore.getState().game?.tier).toBe('easy');
      expect(useGameStore.getState().game?.level).toBe(1);
      expect(useGameStore.getState().error).toBeNull();
    } finally {
      process.off('unhandledRejection', onUnhandled);
    }
  });

  it('paintCells and undo update board, clear hint and lastEvent, and save when changed', async () => {
    await useGameStore.getState().start('easy');
    const puzzle = requireGame().puzzle;
    const sol = solutionCells(puzzle);
    const bad = wrongCell(puzzle, 0);

    useGameStore.getState().cookieAt(bad);
    expect(useGameStore.getState().lastEvent?.kind).toBe('wrong');
    expect(useGameStore.getState().requestHint()).toBe(true);

    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem');
    useGameStore.getState().paintCells([sol[1]], false);
    expect(useGameStore.getState().hint).not.toBeNull();
    expect(useGameStore.getState().lastEvent?.kind).toBe('wrong');
    expect(setItemSpy).not.toHaveBeenCalled();

    useGameStore.getState().paintCells([sol[1], sol[2]], true);
    expect(useGameStore.getState().game?.cells[sol[1]]).toBe('crumb');
    expect(useGameStore.getState().game?.cells[sol[2]]).toBe('crumb');
    expect(useGameStore.getState().hint).toBeNull();
    expect(useGameStore.getState().lastEvent).toBeNull();
    expect(setItemSpy).toHaveBeenCalledTimes(1);

    expect(useGameStore.getState().requestHint()).toBe(true);
    useGameStore.getState().undo();
    expect(useGameStore.getState().game?.cells[sol[1]]).toBe('empty');
    expect(useGameStore.getState().game?.cells[sol[2]]).toBe('empty');
    expect(useGameStore.getState().hint).toBeNull();
    expect(useGameStore.getState().lastEvent).toBeNull();
    expect(setItemSpy).toHaveBeenCalledTimes(2);
  });

  it('requestHint bars hints at 0 hintsLeft, returns false when unavailable, and applyHint clears it', async () => {
    expect(useGameStore.getState().requestHint()).toBe(false);

    await useGameStore.getState().start('easy');
    const game = requireGame();
    useGameStore.setState({ game: { ...game, hintsLeft: 0 } });

    expect(useGameStore.getState().requestHint()).toBe(false);
    expect(useGameStore.getState().hint).toBeNull();
    expect(useGameStore.getState().game?.hintsLeft).toBe(0);

    useGameStore.setState({ game: { ...game, hintsLeft: 1 } });
    expect(useGameStore.getState().requestHint()).toBe(true);
    const firstHint = useGameStore.getState().hint;
    expect(firstHint).not.toBeNull();

    useGameStore.setState({ game: { ...game, hintsLeft: 0 } });
    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem');
    useGameStore.getState().applyHint();
    expect(useGameStore.getState().hint).toBe(firstHint);
    expect(setItemSpy).not.toHaveBeenCalled();

    useGameStore.getState().closeHint();
    expect(useGameStore.getState().hint).toBeNull();
    expect(setItemSpy).not.toHaveBeenCalled();

    useGameStore.setState({ game: { ...game, hintsLeft: 2 } });
    expect(useGameStore.getState().requestHint()).toBe(true);
    useGameStore.getState().applyHint();
    expect(useGameStore.getState().hint).toBeNull();
    expect(useGameStore.getState().game?.hintsLeft).toBe(1);
    expect(useGameStore.getState().lastEvent).toBeNull();
    expect(setItemSpy).toHaveBeenCalledTimes(1);

    solveCurrentGame();
    const sentinelHint = firstHint;
    useGameStore.setState({ hint: sentinelHint });
    expect(useGameStore.getState().requestHint()).toBe(false);
    expect(useGameStore.getState().hint).toBe(sentinelHint);
  });

  it('requestHint returns false on playing game when rule returns null and leaves existing hint', async () => {
    await useGameStore.getState().start('easy');
    expect(useGameStore.getState().requestHint()).toBe(true);
    const existingHint = useGameStore.getState().hint;

    const current = requireGame();
    const brokenCells: GameState['cells'][number][] = [...current.cells];
    brokenCells[0] = 'cookie';
    brokenCells[1] = 'cookie';
    useGameStore.setState({ game: { ...current, cells: brokenCells } });

    expect(useGameStore.getState().requestHint()).toBe(false);
    expect(useGameStore.getState().hint).toBe(existingHint);
  });

  it('blocks starting a locked tier until required wins in previous tier are earned', async () => {
    await useGameStore.getState().start('medium');
    expect(useGameStore.getState().game).toBeNull();
    expect(useGameStore.getState().view).toBe('home');
    expect(useGameStore.getState().loading).toBe(false);

    const unlocked = emptyStats();
    unlocked.tiers.easy.solved = 1;
    useStatsStore.setState({ stats: unlocked });

    await useGameStore.getState().start('medium');
    expect(useGameStore.getState().game?.tier).toBe('medium');
    expect(useGameStore.getState().view).toBe('game');
  });
});
