import { beforeEach, describe, expect, it, vi } from 'vitest';
import { generatePuzzle } from '../engine/index.ts';
import { DEFAULT_SETTINGS, type Settings } from '../game/settings.ts';
import { emptyStats, recordWin, takeLevel } from '../game/stats.ts';
import { easyGame } from '../game/testing.ts';
import type { GameState } from '../game/types.ts';
import {
  readEnvelope,
  removeEnvelope,
  STORAGE_KEYS,
  writeEnvelope,
} from './envelope.ts';
import { clearGame, loadGame, saveGame } from './gameStorage.ts';
import { loadSettings, saveSettings } from './settingsStorage.ts';
import { loadStats, saveStats } from './statsStorage.ts';
import { loadTutorialSeen, saveTutorialSeen } from './tutorialStorage.ts';

beforeEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});

describe('STORAGE_KEYS', () => {
  it('uses the versioned crumbtray v1 keys', () => {
    expect(STORAGE_KEYS).toEqual({
      settings: 'crumbtray:settings:v1',
      stats: 'crumbtray:stats:v1',
      game: 'crumbtray:game:v1',
      tutorial: 'crumbtray:tutorial:v1',
    });
  });
});

describe('envelope', () => {
  it('writes, reads, and removes versioned envelopes', () => {
    writeEnvelope('test:key', 1, { count: 3 });
    expect(
      readEnvelope('test:key', 1, (data) =>
        typeof data === 'object' && data !== null && 'count' in data
          ? data
          : null,
      ),
    ).toEqual({ count: 3 });

    removeEnvelope('test:key');
    expect(localStorage.getItem('test:key')).toBeNull();
  });

  it('returns null for missing keys, invalid JSON, or mismatched version', () => {
    expect(readEnvelope('missing', 1, (d) => d)).toBeNull();

    localStorage.setItem('bad:json', '{not-json');
    expect(readEnvelope('bad:json', 1, (d) => d)).toBeNull();

    localStorage.setItem('newer:v', JSON.stringify({ v: 2, data: { ok: 1 } }));
    expect(readEnvelope('newer:v', 1, (d) => d)).toBeNull();
    expect(localStorage.getItem('newer:v')).not.toBeNull();
  });
});

describe('settingsStorage', () => {
  it('round-trips settings', () => {
    const custom: Settings = {
      placementMode: 'long',
      autoCrumbs: false,
      autoCrumbsRegion: true,
      showConflicts: false,
      showTimer: false,
      colourblindPatterns: false,
      theme: 'dark',
      graphicsQuality: 'low',
      sound: false,
      volume: 35,
      vibration: false,
    };
    saveSettings(custom);
    expect(loadSettings()).toEqual(custom);
  });

  it('returns defaults on missing key, invalid JSON, or newer version', () => {
    expect(loadSettings()).toEqual(DEFAULT_SETTINGS);

    localStorage.setItem(STORAGE_KEYS.settings, 'not json');
    expect(loadSettings()).toEqual(DEFAULT_SETTINGS);

    localStorage.setItem(
      STORAGE_KEYS.settings,
      JSON.stringify({ v: 2, data: { autoCrumbs: false } }),
    );
    expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
  });

  it('keeps valid fields and defaults only invalid or missing fields', () => {
    localStorage.setItem(
      STORAGE_KEYS.settings,
      JSON.stringify({
        v: 1,
        data: {
          placementMode: 'tap',
          autoCrumbs: false,
          autoCrumbsRegion: 'yes',
          showConflicts: false,
        },
      }),
    );

    expect(loadSettings()).toEqual({
      placementMode: DEFAULT_SETTINGS.placementMode,
      autoCrumbs: false,
      autoCrumbsRegion: DEFAULT_SETTINGS.autoCrumbsRegion,
      showConflicts: false,
      showTimer: DEFAULT_SETTINGS.showTimer,
      colourblindPatterns: DEFAULT_SETTINGS.colourblindPatterns,
      theme: DEFAULT_SETTINGS.theme,
      graphicsQuality: DEFAULT_SETTINGS.graphicsQuality,
      sound: DEFAULT_SETTINGS.sound,
      volume: DEFAULT_SETTINGS.volume,
      vibration: DEFAULT_SETTINGS.vibration,
    });
  });

  it('defaults colourblindPatterns to true when missing or invalid and round-trips false', () => {
    localStorage.setItem(
      STORAGE_KEYS.settings,
      JSON.stringify({
        v: 1,
        data: {
          placementMode: 'both',
          autoCrumbs: true,
          autoCrumbsRegion: false,
          showConflicts: true,
          showTimer: true,
        },
      }),
    );
    expect(loadSettings().colourblindPatterns).toBe(true);

    for (const bad of ['maybe', 3]) {
      localStorage.setItem(
        STORAGE_KEYS.settings,
        JSON.stringify({ v: 1, data: { colourblindPatterns: bad } }),
      );
      expect(loadSettings().colourblindPatterns).toBe(true);
    }

    saveSettings({ ...DEFAULT_SETTINGS, colourblindPatterns: false });
    expect(loadSettings().colourblindPatterns).toBe(false);
  });

  it('defaults theme to system when missing or invalid and round-trips light and dark', () => {
    for (const badTheme of ['sepia', 123, null]) {
      localStorage.setItem(
        STORAGE_KEYS.settings,
        JSON.stringify({ v: 1, data: { theme: badTheme } }),
      );
      expect(loadSettings().theme).toBe('system');
    }

    saveSettings({ ...DEFAULT_SETTINGS, theme: 'light' });
    expect(loadSettings().theme).toBe('light');

    saveSettings({ ...DEFAULT_SETTINGS, theme: 'dark' });
    expect(loadSettings().theme).toBe('dark');
  });

  it('defaults graphicsQuality to high when missing or invalid and round-trips low', () => {
    for (const badQuality of ['ultra', 0, null]) {
      localStorage.setItem(
        STORAGE_KEYS.settings,
        JSON.stringify({ v: 1, data: { graphicsQuality: badQuality } }),
      );
      expect(loadSettings().graphicsQuality).toBe('high');
    }

    saveSettings({ ...DEFAULT_SETTINGS, graphicsQuality: 'low' });
    expect(loadSettings().graphicsQuality).toBe('low');
  });

  it('defaults and clamps sound, volume, and vibration on invalid values', () => {
    localStorage.setItem(
      STORAGE_KEYS.settings,
      JSON.stringify({ v: 1, data: {} }),
    );
    expect(loadSettings()).toMatchObject({
      sound: true,
      volume: 60,
      vibration: true,
    });

    for (const badBool of ['yes', 1]) {
      localStorage.setItem(
        STORAGE_KEYS.settings,
        JSON.stringify({
          v: 1,
          data: { sound: badBool, vibration: badBool },
        }),
      );
      const loaded = loadSettings();
      expect(loaded.sound).toBe(true);
      expect(loaded.vibration).toBe(true);
    }

    for (const badVolume of ['loud', null]) {
      localStorage.setItem(
        STORAGE_KEYS.settings,
        JSON.stringify({ v: 1, data: { volume: badVolume } }),
      );
      expect(loadSettings().volume).toBe(60);
    }

    localStorage.setItem(
      STORAGE_KEYS.settings,
      JSON.stringify({ v: 1, data: { volume: -5 } }),
    );
    expect(loadSettings().volume).toBe(0);

    localStorage.setItem(
      STORAGE_KEYS.settings,
      JSON.stringify({ v: 1, data: { volume: 150 } }),
    );
    expect(loadSettings().volume).toBe(100);

    localStorage.setItem(
      STORAGE_KEYS.settings,
      JSON.stringify({ v: 1, data: { volume: 42.6 } }),
    );
    expect(loadSettings().volume).toBe(43);

    saveSettings({
      ...DEFAULT_SETTINGS,
      sound: false,
      volume: 0,
      vibration: false,
    });
    expect(loadSettings()).toMatchObject({
      sound: false,
      volume: 0,
      vibration: false,
    });
  });
});

describe('statsStorage', () => {
  it('round-trips stats', () => {
    let stats = recordWin(emptyStats(), 'easy', 14200, false, false);
    stats = takeLevel(stats, 'easy').stats;
    saveStats(stats);
    expect(loadStats()).toEqual(stats);
  });

  it('rejects stats with invalid JSON, wrong version, or invalid fields', () => {
    localStorage.setItem(STORAGE_KEYS.stats, '{bad');
    expect(loadStats()).toEqual(emptyStats());

    localStorage.setItem(
      STORAGE_KEYS.stats,
      JSON.stringify({ v: 2, data: emptyStats() }),
    );
    expect(loadStats()).toEqual(emptyStats());

    const negativeSolved = emptyStats();
    negativeSolved.tiers.easy.solved = -1;
    saveStats(negativeSolved);
    expect(loadStats()).toEqual(emptyStats());

    const negativeBestMs = emptyStats();
    negativeBestMs.tiers.medium.bestMs = -5;
    saveStats(negativeBestMs);
    expect(loadStats()).toEqual(emptyStats());

    const negativeLevel = emptyStats();
    negativeLevel.nextLevel.hard = -1;
    saveStats(negativeLevel);
    expect(loadStats()).toEqual(emptyStats());

    const fractionalCount = emptyStats();
    fractionalCount.bonusHints = 1.5;
    saveStats(fractionalCount);
    expect(loadStats()).toEqual(emptyStats());
  });
});

describe('gameStorage', () => {
  function writeRawGame(data: unknown, version = 1): void {
    localStorage.setItem(
      STORAGE_KEYS.game,
      JSON.stringify({ v: version, data }),
    );
  }

  it('round-trips a game state including history', () => {
    const base = easyGame();
    const cells = [...base.cells];
    cells[0] = 'cookie';
    cells[1] = 'crumb';
    const state: GameState = {
      ...base,
      cells,
      lives: 2,
      hintsLeft: 1,
      elapsedMs: 4321,
      history: [{ changes: [{ cell: 0, before: 'empty' }] }],
      retried: true,
    };

    saveGame(state);
    expect(loadGame()).toEqual(state);

    clearGame();
    expect(loadGame()).toBeNull();
  });

  it('returns null on invalid JSON and leaves v: 2 records intact until next save', () => {
    localStorage.setItem(STORAGE_KEYS.game, '{corrupt');
    expect(loadGame()).toBeNull();

    const v2Payload = JSON.stringify({ v: 2, data: { future: true } });
    localStorage.setItem(STORAGE_KEYS.game, v2Payload);
    expect(loadGame()).toBeNull();
    expect(localStorage.getItem(STORAGE_KEYS.game)).toBe(v2Payload);

    const game = easyGame();
    saveGame(game);
    expect(loadGame()).toEqual(game);
  });

  it('rejects cells.length off by one', () => {
    const base = easyGame();
    writeRawGame({ ...base, cells: base.cells.slice(1) });
    expect(loadGame()).toBeNull();
  });

  it('rejects an invalid region layout', () => {
    const base = easyGame();
    const brokenRegions = base.puzzle.regions.map(() => 0);
    writeRawGame({
      ...base,
      puzzle: { ...base.puzzle, regions: brokenRegions },
    });
    expect(loadGame()).toBeNull();
  });

  it('rejects a puzzle whose size does not match the tier', () => {
    const base = easyGame();
    writeRawGame({ ...base, tier: 'medium' });
    expect(loadGame()).toBeNull();
  });

  it('rejects invalid lives values', () => {
    const base = easyGame();
    writeRawGame({ ...base, lives: 4 });
    expect(loadGame()).toBeNull();

    writeRawGame({ ...base, lives: 0, status: 'playing' });
    expect(loadGame()).toBeNull();
  });

  it('rejects hintsLeft above initialHints or negative hints', () => {
    const base = easyGame(2);
    writeRawGame({ ...base, hintsLeft: 3 });
    expect(loadGame()).toBeNull();

    writeRawGame({ ...base, hintsLeft: -1 });
    expect(loadGame()).toBeNull();
  });

  it('rejects an unknown tier', () => {
    const base = easyGame();
    writeRawGame({ ...base, tier: 'mythic' });
    expect(loadGame()).toBeNull();
  });

  it('rejects a puzzle that is not an object', () => {
    const base = easyGame();
    writeRawGame({ ...base, puzzle: 'not-an-object' });
    expect(loadGame()).toBeNull();

    writeRawGame({ ...base, puzzle: null });
    expect(loadGame()).toBeNull();
  });

  it('rejects a history entry with before of locked or out-of-range cell index', () => {
    const base = easyGame();
    writeRawGame({
      ...base,
      history: [{ changes: [{ cell: 0, before: 'locked' }] }],
    });
    expect(loadGame()).toBeNull();

    writeRawGame({
      ...base,
      history: [
        {
          changes: [
            { cell: base.puzzle.size * base.puzzle.size, before: 'empty' },
          ],
        },
      ],
    });
    expect(loadGame()).toBeNull();
  });

  it('drops and clears finished games', () => {
    const won: GameState = { ...easyGame(), status: 'won' };
    saveGame(won);
    expect(loadGame()).toBeNull();
    expect(localStorage.getItem(STORAGE_KEYS.game)).toBeNull();
  });

  it('accepts a tampered save holding another valid puzzle for the tier', () => {
    const other = generatePuzzle('easy', 1);
    const tampered: GameState = {
      ...easyGame(),
      puzzle: other.puzzle,
      cells: Array.from(
        { length: other.puzzle.size * other.puzzle.size },
        () => 'empty',
      ),
    };
    saveGame(tampered);
    expect(loadGame()).toEqual(tampered);
  });

  it('swallows storage errors when setItem throws', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });

    expect(() => saveGame(easyGame())).not.toThrow();
    expect(() => saveSettings(DEFAULT_SETTINGS)).not.toThrow();
    expect(() => saveStats(emptyStats())).not.toThrow();
  });
});

describe('tutorialStorage', () => {
  it('returns false when key is missing and true after saveTutorialSeen(true)', () => {
    expect(loadTutorialSeen()).toBe(false);

    saveTutorialSeen(true);
    expect(loadTutorialSeen()).toBe(true);

    saveTutorialSeen(false);
    expect(loadTutorialSeen()).toBe(false);
  });

  it('returns false for corrupt JSON, wrong version, or non-boolean seen', () => {
    localStorage.setItem(STORAGE_KEYS.tutorial, '{not-json');
    expect(loadTutorialSeen()).toBe(false);

    localStorage.setItem(
      STORAGE_KEYS.tutorial,
      JSON.stringify({ v: 2, data: { seen: true } }),
    );
    expect(loadTutorialSeen()).toBe(false);

    localStorage.setItem(
      STORAGE_KEYS.tutorial,
      JSON.stringify({ v: 1, data: { seen: 'yes' } }),
    );
    expect(loadTutorialSeen()).toBe(false);
  });
});
