export type PlacementMode = 'double' | 'long' | 'both';
export type ThemeMode = 'system' | 'light' | 'dark';
export type GraphicsQuality = 'high' | 'low';

export interface Settings {
  placementMode: PlacementMode;
  autoCrumbs: boolean;
  autoCrumbsRegion: boolean;
  showConflicts: boolean;
  showTimer: boolean;
  colourblindPatterns: boolean;
  theme: ThemeMode;
  graphicsQuality: GraphicsQuality;
  sound: boolean;
  volume: number;
  vibration: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  placementMode: 'both',
  autoCrumbs: true,
  autoCrumbsRegion: false,
  showConflicts: true,
  showTimer: true,
  colourblindPatterns: true,
  theme: 'system',
  graphicsQuality: 'high',
  sound: true,
  volume: 60,
  vibration: true,
};

export type ActionSettings = Pick<Settings, 'autoCrumbs' | 'autoCrumbsRegion'>;
