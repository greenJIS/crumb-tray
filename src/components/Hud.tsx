import type { TierId } from '../engine/index.ts';
import { START_LIVES } from '../game/types.ts';
import { NO_HINT_TEXT } from '../lib/text.ts';
import { useGameStore } from '../store/gameStore.ts';
import { useSettingsStore } from '../store/settingsStore.ts';
import { ActionToggle } from './ActionToggle.tsx';
import { Hearts } from './Hearts.tsx';
import { Timer } from './Timer.tsx';

export interface HudProps {
  readonly onNotice: (message: string) => void;
}

const TIER_LABELS: Record<TierId, string> = {
  easy: 'Easy',
  medium: 'Medium',
  hard: 'Hard',
  expert: 'Expert',
  master: 'Master',
};

export function Hud({ onNotice }: HudProps) {
  const game = useGameStore((s) => s.game);
  const actionMode = useGameStore((s) => s.actionMode);
  const undo = useGameStore((s) => s.undo);
  const requestHint = useGameStore((s) => s.requestHint);
  const setActionMode = useGameStore((s) => s.setActionMode);
  const togglePause = useGameStore((s) => s.togglePause);
  const showTimer = useSettingsStore((s) => s.settings.showTimer);

  if (game === null) return null;

  const handleHint = () => {
    if (!requestHint()) {
      onNotice(NO_HINT_TEXT);
    }
  };

  return (
    <header
      aria-label="Game status and controls"
      className="flex flex-col gap-2"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-base font-bold text-cocoa">
          {TIER_LABELS[game.tier]}
        </span>
        <Hearts lives={game.lives} max={START_LIVES} />
        {showTimer && <Timer ms={game.elapsedMs} />}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <ActionToggle mode={actionMode} onChange={setActionMode} />
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={game.history.length === 0}
            onClick={undo}
            className="min-h-11 min-w-11 rounded-lg border border-cocoa/25 px-3 text-sm font-medium text-cocoa transition-colors hover:bg-cocoa/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:cursor-not-allowed disabled:opacity-50"
          >
            Undo
          </button>
          <button
            type="button"
            onClick={handleHint}
            className="min-h-11 min-w-11 rounded-lg border border-cocoa/25 px-3 text-sm font-medium text-cocoa transition-colors hover:bg-cocoa/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            Hint ({game.hintsLeft})
          </button>
          <button
            type="button"
            onClick={togglePause}
            className="min-h-11 min-w-11 rounded-lg border border-cocoa/25 px-3 text-sm font-medium text-cocoa transition-colors hover:bg-cocoa/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            Pause
          </button>
        </div>
      </div>
    </header>
  );
}
