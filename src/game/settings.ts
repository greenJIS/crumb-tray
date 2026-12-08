export type PlacementMode = 'double' | 'long' | 'both';
export type ThemeMode = 'light' | 'dark';

export interface Settings {
  placementMode: PlacementMode;
  autoCrumbs: boolean;
  autoCrumbsRegion: boolean;
  showConflicts: boolean;
  showTimer: boolean;
  colourblindPatterns: boolean;
  theme: ThemeMode;
  sound: boolean;
  volume: number;
  vibration: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  placementMode: 'both',
  autoCrumbs: false,
  autoCrumbsRegion: false,
  showConflicts: true,
  showTimer: false,
  colourblindPatterns: false,
  theme: 'light',
  sound: true,
  volume: 60,
  vibration: true,
};

export type ActionSettings = Pick<Settings, 'autoCrumbs' | 'autoCrumbsRegion'>;
