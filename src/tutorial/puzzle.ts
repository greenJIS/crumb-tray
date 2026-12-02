import type { Puzzle } from '../engine/index.ts';

export const TUTORIAL_PUZZLE: Puzzle = {
  size: 4,
  regions: [0, 0, 0, 1, 0, 0, 1, 1, 2, 3, 1, 1, 3, 3, 3, 1],
  solution: [1, 3, 0, 2],
};
