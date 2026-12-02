export type PlacementMode = 'double' | 'long' | 'both';

export interface Settings {
  placementMode: PlacementMode;
  autoCrumbs: boolean;
  autoCrumbsRegion: boolean;
  showConflicts: boolean;
  showTimer: boolean;
  colourblindPatterns: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  placementMode: 'both',
  autoCrumbs: true,
  autoCrumbsRegion: false,
  showConflicts: true,
  showTimer: true,
  colourblindPatterns: true,
};

export type ActionSettings = Pick<Settings, 'autoCrumbs' | 'autoCrumbsRegion'>;
