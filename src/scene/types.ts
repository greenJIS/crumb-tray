import type { GraphicsQuality } from '../game/settings.ts';
import type { CellState, GameStatus } from '../game/types.ts';
import type { ResolvedTheme } from '../lib/theme.ts';

export interface TrayScenePropsShape {
  cells: readonly CellState[];
  regions: readonly number[];
  size: number;
  status: GameStatus;
  reducedMotion: boolean;
  theme?: ResolvedTheme;
  quality?: GraphicsQuality;
  sceneKey: string;
  seed: number;
  hidden: boolean;
  onFirstFrame: () => void;
  onFailure: (reason: 'lost' | 'error') => void;
  onRestored: () => void;
  onLowFps?: () => void;
}
