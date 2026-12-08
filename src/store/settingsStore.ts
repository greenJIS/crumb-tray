import { create } from 'zustand';
import { DEFAULT_SETTINGS, type Settings } from '../game/settings.ts';
import { loadSettings, saveSettings } from '../storage/settingsStorage.ts';

export interface SettingsStore {
  settings: Settings;
  update: (patch: Partial<Settings>) => void;
  reset: () => void;
}

export const useSettingsStore = create<SettingsStore>()((set, get) => ({
  settings: loadSettings(),
  update: (patch) => {
    const next: Settings = { ...get().settings, ...patch };
    saveSettings(next);
    set({ settings: next });
  },
  reset: () => {
    const next: Settings = { ...DEFAULT_SETTINGS };
    saveSettings(next);
    set({ settings: next });
  },
}));
