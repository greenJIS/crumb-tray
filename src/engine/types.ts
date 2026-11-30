export type TierId = 'easy' | 'medium' | 'hard' | 'expert' | 'master';

export type TechniqueLevel = 1 | 2 | 3 | 4 | 5;

export interface Layout {
  readonly size: number;
  readonly regions: readonly number[];
}

export interface Puzzle extends Layout {
  readonly solution: readonly number[];
}
