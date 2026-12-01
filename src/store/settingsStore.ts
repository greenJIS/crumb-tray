import { create } from 'zustand';
import type { Settings } from '../game/settings.ts';
import { loadSettings, saveSettings } from '../storage/settingsStorage.ts';

export interface SettingsStore {
  settings: Settings;
  update: (patch: Partial<Settings>) => void;
}

export const useSettingsStore = create<SettingsStore>()((set, get) => ({
  settings: loadSettings(),
  update: (patch) => {
    const next: Settings = { ...get().settings, ...patch };
    saveSettings(next);
    set({ settings: next });
  },
}));
