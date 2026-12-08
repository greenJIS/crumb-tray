import type { TierId } from '../engine/index.ts';
import { cookiesOf } from '../game/core.ts';
import { START_LIVES } from '../game/types.ts';
import { NO_HINTS_LEFT_TEXT, NO_HINT_TEXT } from '../lib/text.ts';
import { useGameStore } from '../store/gameStore.ts';
import { useSettingsStore } from '../store/settingsStore.ts';
import { ActionToggle } from './ActionToggle.tsx';
import { Hearts } from './Hearts.tsx';
import { Timer } from './Timer.tsx';

export interface HudProps {
  readonly onNotice: (message: string) => void;
  readonly variant?: 'standalone' | 'stage';
}

const TIER_LABELS: Record<TierId, string> = {
  easy: 'Easy',
  medium: 'Medium',
  hard: 'Hard',
  expert: 'Expert',
  master: 'Master',
};

const DOCK_BUTTON_CLASS =
  'min-h-11 min-w-11 rounded-[14px] border border-tray-card-border bg-tray-pill px-3 text-sm font-bold text-ink shadow-[0_3px_0_var(--color-tray-pill-shadow)] transition-transform active:translate-y-0.5 hover:bg-ink/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-focus disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none motion-reduce:active:translate-y-0';

export function HudStatusStrip({
  showTier = false,
  levelLabel,
}: {
  readonly showTier?: boolean;
  readonly levelLabel?: string;
}) {
  const game = useGameStore((s) => s.game);
  const showTimer = useSettingsStore((s) => s.settings.showTimer);

  if (game === null) return null;

  const cookiesPlaced = cookiesOf(game).length;

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] border border-tray-card-border bg-tray-card px-3 py-1.5 text-sm font-bold text-ink">
      <div className="flex items-center gap-2">
        {levelLabel !== undefined ? (
          <span className="text-sm font-bold text-ink">{levelLabel}</span>
        ) : (
          showTier && (
            <span className="text-sm font-bold text-ink">
              {TIER_LABELS[game.tier]}
            </span>
          )
        )}
        <span aria-label={`Cookies: ${cookiesPlaced} of ${game.puzzle.size}`}>
          {`${cookiesPlaced} / ${game.puzzle.size}`}
        </span>
      </div>
      <Hearts lives={game.lives} max={START_LIVES} />
      {showTimer && <Timer ms={game.elapsedMs} />}
    </div>
  );
}

export function HudDock({
  onNotice,
  onEmptyHints,
  showPause = false,
}: {
  readonly onNotice: (message: string) => void;
  readonly onEmptyHints?: () => void;
  readonly showPause?: boolean;
}) {
  const game = useGameStore((s) => s.game);
  const actionMode = useGameStore((s) => s.actionMode);
  const undo = useGameStore((s) => s.undo);
  const requestHint = useGameStore((s) => s.requestHint);
  const setActionMode = useGameStore((s) => s.setActionMode);
  const togglePause = useGameStore((s) => s.togglePause);

  if (game === null) return null;

  const handleHint = () => {
    if (game.hintsLeft <= 0) {
      if (onEmptyHints !== undefined) {
        onEmptyHints();
      } else {
        onNotice(NO_HINTS_LEFT_TEXT);
      }
      return;
    }
    if (!requestHint()) {
      onNotice(NO_HINT_TEXT);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <ActionToggle mode={actionMode} onChange={setActionMode} />
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={game.history.length === 0}
          onClick={undo}
          className={DOCK_BUTTON_CLASS}
        >
          Undo
        </button>
        <button
          type="button"
          onClick={handleHint}
          className={DOCK_BUTTON_CLASS}
        >
          Hint ({game.hintsLeft})
        </button>
        {showPause && (
          <button
            type="button"
            onClick={togglePause}
            className={DOCK_BUTTON_CLASS}
          >
            Pause
          </button>
        )}
      </div>
    </div>
  );
}

export function Hud({ onNotice, variant = 'standalone' }: HudProps) {
  const game = useGameStore((s) => s.game);
  if (game === null) return null;

  if (variant === 'stage') {
    return (
      <>
        <HudStatusStrip />
        <HudDock onNotice={onNotice} />
      </>
    );
  }

  return (
    <header
      aria-label="Game status and controls"
      className="flex flex-col gap-2"
    >
      <HudStatusStrip showTier />
      <HudDock onNotice={onNotice} showPause />
    </header>
  );
}
