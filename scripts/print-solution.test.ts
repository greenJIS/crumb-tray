import { describe, expect, it } from 'vitest';
import { generatePuzzle } from '../src/engine/generate.ts';
import { solutionMoves } from './print-solution.ts';

describe('solutionMoves', () => {
  it('returns 1-based row/col pairs matching generatePuzzle solution for easy level 0', () => {
    const { puzzle } = generatePuzzle('easy', 0);
    const moves = solutionMoves('easy', 0);

    expect(moves).toHaveLength(puzzle.size);
    expect(moves.map((m) => m.row)).toEqual(
      Array.from({ length: puzzle.size }, (_, idx) => idx + 1),
    );

    for (const move of moves) {
      expect(move).toEqual({
        row: move.row,
        col: puzzle.solution[move.row - 1] + 1,
      });
    }
  });
});
