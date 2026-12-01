import type { CellState, GameStatus } from '../game/types.ts';

export interface TrayScenePropsShape {
  cells: readonly CellState[];
  regions: readonly number[];
  size: number;
  status: GameStatus;
  reducedMotion: boolean;
  sceneKey: string;
  seed: number;
  hidden: boolean;
  onFirstFrame: () => void;
  onFailure: (reason: 'lost' | 'error') => void;
  onRestored: () => void;
}
