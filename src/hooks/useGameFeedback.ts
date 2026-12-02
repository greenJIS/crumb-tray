import { useEffect, useRef } from 'react';
import type { Hint } from '../game/hints.ts';
import type { GameState } from '../game/types.ts';
import { feedbackKind } from '../lib/feedback.ts';
import { haptics } from '../lib/haptics.ts';
import { sound } from '../lib/sound.ts';

export interface FeedbackSettings {
  readonly sound: boolean;
  readonly volume: number;
  readonly vibration: boolean;
}

/**
 * Triggers procedural sound effects and tactile vibration on gameplay state
 * or hint transitions, ignoring timer ticks and settings-only updates.
 */
export function useGameFeedback(
  game: GameState | null,
  hint: Hint | null,
  settings: FeedbackSettings,
): void {
  const prevGameRef = useRef<GameState | null>(game);
  const prevHintRef = useRef<Hint | null>(hint);
  const settingsRef = useRef<FeedbackSettings>(settings);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  useEffect(() => {
    const prevGame = prevGameRef.current;
    const prevHint = prevHintRef.current;
    prevGameRef.current = game;
    prevHintRef.current = hint;

    if (game === null) return;

    const kind = feedbackKind(prevGame, game, prevHint, hint);
    if (kind === null) return;

    const { sound: soundEnabled, volume, vibration } = settingsRef.current;
    sound.play(kind, { sound: soundEnabled, volume });
    haptics.tap(kind, vibration);
  }, [game, hint]);
}
