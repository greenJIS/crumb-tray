import { useEffect, useRef, useState } from 'react';
import type { Hint } from '../game/hints.ts';
import type { GameState } from '../game/types.ts';
import { announcement } from '../lib/text.ts';

export interface AnnouncementResult {
  readonly text: string;
  readonly id: number;
}

/**
 * Tracks changes to `game` and `hint` across renders and exposes the latest
 * live-region announcement text alongside a monotonically increasing key `id`.
 */
export function useAnnouncement(
  game: GameState | null,
  hint: Hint | null,
): AnnouncementResult {
  const prevGameRef = useRef<GameState | null>(null);
  const prevHintRef = useRef<Hint | null>(null);
  const [result, setResult] = useState<AnnouncementResult>({ text: '', id: 0 });

  useEffect(() => {
    const prevGame = prevGameRef.current;
    const prevHint = prevHintRef.current;
    prevGameRef.current = game;
    prevHintRef.current = hint;

    if (game === null) return;
    const nextText = announcement(prevGame, game, prevHint, hint);
    if (nextText !== null) {
      setResult((current) => ({ text: nextText, id: current.id + 1 }));
    }
  }, [game, hint]);

  return result;
}
