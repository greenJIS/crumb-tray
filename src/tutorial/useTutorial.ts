import { useCallback, useState } from 'react';
import { placeCookie, toggleCrumb } from '../game/actions.ts';
import type { ActionSettings } from '../game/settings.ts';
import { type CellState, type GameState, START_LIVES } from '../game/types.ts';
import { TUTORIAL_PUZZLE } from './puzzle.ts';
import {
  checkInput,
  TUTORIAL_STEPS,
  type TutorialInput,
  type TutorialStep,
} from './steps.ts';

interface TutorialHookState {
  readonly index: number;
  readonly game: GameState;
  readonly message: string | null;
}

const TUTORIAL_SETTINGS: ActionSettings = {
  autoCrumbs: false,
  autoCrumbsRegion: false,
};

function createInitialGame(): GameState {
  const cellCount = TUTORIAL_PUZZLE.size * TUTORIAL_PUZZLE.size;
  return {
    puzzle: TUTORIAL_PUZZLE,
    tier: 'easy',
    level: 0,
    cells: Array<CellState>(cellCount).fill('empty'),
    lives: START_LIVES,
    hintsLeft: 0,
    initialHints: 0,
    elapsedMs: 0,
    status: 'playing',
    history: [],
    retried: false,
  };
}

function createInitialState(): TutorialHookState {
  return {
    index: 0,
    game: createInitialGame(),
    message: null,
  };
}

/**
 * Manages local-only state for the scripted 4x4 tutorial without touching stores or storage.
 */
export function useTutorial(): {
  step: TutorialStep;
  game: GameState;
  message: string | null;
  send: (input: TutorialInput) => void;
  done: boolean;
} {
  const [state, setState] = useState<TutorialHookState>(createInitialState);

  const send = useCallback((input: TutorialInput) => {
    setState((prev) => {
      const currentStep = TUTORIAL_STEPS[prev.index];
      const verdict = checkInput(currentStep, input);

      if (verdict === 'allow') {
        const nextGame =
          input.action === 'crumb'
            ? toggleCrumb(prev.game, input.cell)
            : placeCookie(prev.game, input.cell, TUTORIAL_SETTINGS).state;
        const nextIndex = Math.min(prev.index + 1, TUTORIAL_STEPS.length - 1);
        return { index: nextIndex, game: nextGame, message: null };
      }

      const nextMessage =
        verdict === 'wrong-gesture'
          ? currentStep.wrongGesture
          : currentStep.wrongCell;
      if (prev.message === nextMessage) {
        return prev;
      }
      return { ...prev, message: nextMessage };
    });
  }, []);

  const step = TUTORIAL_STEPS[state.index];
  const done = state.index === TUTORIAL_STEPS.length - 1;

  return {
    step,
    game: state.game,
    message: state.message,
    send,
    done,
  };
}
