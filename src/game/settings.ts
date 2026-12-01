export type PlacementMode = 'double' | 'long' | 'both';

export interface Settings {
  placementMode: PlacementMode;
  autoCrumbs: boolean;
  autoCrumbsRegion: boolean;
  showConflicts: boolean;
  showTimer: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  placementMode: 'both',
  autoCrumbs: true,
  autoCrumbsRegion: false,
  showConflicts: true,
  showTimer: true,
};

export type ActionSettings = Pick<Settings, 'autoCrumbs' | 'autoCrumbsRegion'>;
