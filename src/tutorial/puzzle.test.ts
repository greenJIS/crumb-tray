import { describe, expect, it } from 'vitest';
import { countSolutions, validatePuzzleShape } from '../engine/index.ts';
import { TUTORIAL_PUZZLE } from './puzzle.ts';

describe('TUTORIAL_PUZZLE', () => {
  it('has a valid 4x4 puzzle shape and a unique solution', () => {
    expect(TUTORIAL_PUZZLE.size).toBe(4);
    expect(validatePuzzleShape(TUTORIAL_PUZZLE)).toBeNull();
    expect(countSolutions(TUTORIAL_PUZZLE, 2)).toBe(1);
  });
});
