import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_SETTINGS } from '../game/settings.ts';
import { STORAGE_KEYS } from '../storage/envelope.ts';
import { loadSettings } from '../storage/settingsStorage.ts';
import { useSettingsStore } from './settingsStore.ts';

beforeEach(() => {
  localStorage.clear();
  useSettingsStore.setState({ settings: { ...DEFAULT_SETTINGS } });
});

describe('useSettingsStore', () => {
  it('initializes with DEFAULT_SETTINGS when storage is empty', () => {
    expect(useSettingsStore.getState().settings).toEqual(DEFAULT_SETTINGS);
  });

  it('merges partial updates, updates store state, and persists to storage', () => {
    useSettingsStore.getState().update({
      autoCrumbs: true,
      placementMode: 'long',
    });

    const expected = {
      ...DEFAULT_SETTINGS,
      autoCrumbs: true,
      placementMode: 'long' as const,
    };

    expect(useSettingsStore.getState().settings).toEqual(expected);
    expect(loadSettings()).toEqual(expected);
    expect(localStorage.getItem(STORAGE_KEYS.settings)).not.toBeNull();
  });

  it('survives re-creating the store from storage', async () => {
    useSettingsStore.getState().update({
      autoCrumbsRegion: true,
      showConflicts: false,
      showTimer: true,
    });

    vi.resetModules();
    const { useSettingsStore: reloadedStore } =
      await import('./settingsStore.ts');

    expect(reloadedStore.getState().settings).toEqual({
      ...DEFAULT_SETTINGS,
      autoCrumbsRegion: true,
      showConflicts: false,
      showTimer: true,
    });
  });

  it('reset restores DEFAULT_SETTINGS and persists them to storage', () => {
    useSettingsStore.getState().update({
      placementMode: 'double',
      autoCrumbs: true,
      autoCrumbsRegion: true,
      showConflicts: false,
      showTimer: true,
      colourblindPatterns: true,
      theme: 'dark',
      sound: false,
      volume: 15,
      vibration: false,
    });

    useSettingsStore.getState().reset();

    expect(useSettingsStore.getState().settings).toEqual(DEFAULT_SETTINGS);
    expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
  });
});
