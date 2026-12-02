export type PlacementMode = 'double' | 'long' | 'both';

export interface Settings {
  placementMode: PlacementMode;
  autoCrumbs: boolean;
  autoCrumbsRegion: boolean;
  showConflicts: boolean;
  showTimer: boolean;
  colourblindPatterns: boolean;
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
  sound: true,
  volume: 60,
  vibration: true,
};

export type ActionSettings = Pick<Settings, 'autoCrumbs' | 'autoCrumbsRegion'>;
