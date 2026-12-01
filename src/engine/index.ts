export { generateAsync } from './client.ts';
export { type GeneratedPuzzle, generatePuzzle } from './generate.ts';
export { gradePuzzle } from './grade.ts';
export { findHint, findWrongCrumbs, mostConstrainedRegion } from './hint.ts';
export {
  isAdjacent,
  isCorrectCookie,
  isSolved,
  validatePuzzleShape,
  violations,
} from './rules.ts';
export type { Violation } from './rules.ts';
export { countSolutions, solve } from './solver.ts';
export type { Step, TechniqueName } from './techniques/index.ts';
export { TIER_IDS, TIERS } from './tiers.ts';
export type { Layout, Puzzle, TierId } from './types.ts';
