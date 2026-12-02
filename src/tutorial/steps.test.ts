import { describe, expect, it } from 'vitest';
import { checkInput, TUTORIAL_STEPS, type TutorialInput } from './steps.ts';

const SOLUTION_CELLS = [1, 7, 8, 14];

describe('TUTORIAL_STEPS', () => {
  it('defines seven sequential steps ending with allow: null', () => {
    expect(TUTORIAL_STEPS.map((step) => step.id)).toEqual([
      1, 2, 3, 4, 5, 6, 7,
    ]);
    expect(TUTORIAL_STEPS[6].allow).toBeNull();
  });

  it('targets solution cells for cookie steps and non-solution cells 12 and 13 for crumbs', () => {
    const cookieSteps = TUTORIAL_STEPS.filter(
      (step) => step.allow?.action === 'cookie',
    );
    const crumbSteps = TUTORIAL_STEPS.filter(
      (step) => step.allow?.action === 'crumb',
    );

    expect(cookieSteps).toHaveLength(4);
    for (const step of cookieSteps) {
      expect(SOLUTION_CELLS).toContain(step.allow?.cell);
    }

    expect(crumbSteps.map((step) => step.allow?.cell)).toEqual([12, 13]);
    for (const cell of [12, 13]) {
      expect(SOLUTION_CELLS).not.toContain(cell);
    }
  });
});

describe('checkInput', () => {
  it('returns allow, wrong-gesture, and wrong-cell appropriately', () => {
    for (const step of TUTORIAL_STEPS) {
      if (step.allow === null) {
        for (const action of ['cookie', 'crumb'] as const) {
          for (let cell = 0; cell < 16; cell++) {
            expect(checkInput(step, { action, cell })).toBe('wrong-cell');
          }
        }
        continue;
      }

      const otherAction: TutorialInput['action'] =
        step.allow.action === 'cookie' ? 'crumb' : 'cookie';
      const otherCell = (step.allow.cell + 1) % 16;

      expect(checkInput(step, step.allow)).toBe('allow');
      expect(
        checkInput(step, { action: otherAction, cell: step.allow.cell }),
      ).toBe('wrong-gesture');
      expect(
        checkInput(step, { action: step.allow.action, cell: otherCell }),
      ).toBe('wrong-cell');
      expect(checkInput(step, { action: otherAction, cell: otherCell })).toBe(
        'wrong-cell',
      );
    }
  });
});
