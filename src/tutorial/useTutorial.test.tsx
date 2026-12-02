import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import type { TutorialInput } from './steps.ts';
import { useTutorial } from './useTutorial.ts';

const SCRIPTED_INPUTS: readonly TutorialInput[] = [
  { action: 'cookie', cell: 8 },
  { action: 'crumb', cell: 12 },
  { action: 'crumb', cell: 13 },
  { action: 'cookie', cell: 14 },
  { action: 'cookie', cell: 7 },
  { action: 'cookie', cell: 1 },
];

describe('useTutorial', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('guides through steps 1 to 7, rejects wrong inputs without mutating game, and writes no storage', () => {
    const { result } = renderHook(() => useTutorial());

    expect(result.current.step.id).toBe(1);
    expect(result.current.done).toBe(false);
    expect(result.current.message).toBeNull();
    expect(result.current.game.lives).toBe(3);

    for (let i = 0; i < SCRIPTED_INPUTS.length; i++) {
      const currentStep = result.current.step;
      const allow = SCRIPTED_INPUTS[i];
      expect(currentStep.id).toBe(i + 1);

      const beforeGame = result.current.game;
      const otherCell = (allow.cell + 1) % 16;
      const otherAction: TutorialInput['action'] =
        allow.action === 'cookie' ? 'crumb' : 'cookie';

      act(() => {
        result.current.send({ action: allow.action, cell: otherCell });
      });
      expect(result.current.game).toBe(beforeGame);
      expect(result.current.step.id).toBe(i + 1);
      expect(result.current.message).toBe(currentStep.wrongCell);

      act(() => {
        result.current.send({ action: otherAction, cell: allow.cell });
      });
      expect(result.current.game).toBe(beforeGame);
      expect(result.current.step.id).toBe(i + 1);
      expect(result.current.message).toBe(currentStep.wrongGesture);

      act(() => {
        result.current.send(allow);
      });
      expect(result.current.step.id).toBe(i + 2);
      expect(result.current.message).toBeNull();
    }

    expect(result.current.step.id).toBe(7);
    expect(result.current.done).toBe(true);
    expect(result.current.game.lives).toBe(3);

    for (const cell of [8, 14, 7, 1]) {
      expect(result.current.game.cells[cell]).toBe('cookie');
    }
    for (const cell of [12, 13]) {
      expect(result.current.game.cells[cell]).toBe('crumb');
    }

    const finishedGame = result.current.game;
    for (const input of [
      { action: 'cookie', cell: 0 },
      { action: 'crumb', cell: 8 },
    ] satisfies TutorialInput[]) {
      act(() => {
        result.current.send(input);
      });
      expect(result.current.game).toBe(finishedGame);
      expect(result.current.step.id).toBe(7);
      expect(result.current.done).toBe(true);
      expect(result.current.message).toBe('Tap Done to finish.');
    }

    expect(localStorage.getItem('crumbtray:game:v1')).toBeNull();
    expect(localStorage.getItem('crumbtray:stats:v1')).toBeNull();
  });
});
