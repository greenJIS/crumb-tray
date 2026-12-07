import { START_LIVES } from '../../game/types.ts';
import { formatTime } from '../../lib/tierLabels.ts';
import { useGameStore } from '../../store/gameStore.ts';
import { useStatsStore } from '../../store/statsStore.ts';
import { ConfettiBurst } from '../ConfettiBurst.tsx';
import { Modal } from '../Modal.tsx';

const NOOP = () => {};

export interface WinModalProps {
  readonly open?: boolean;
}

export function WinModal({ open = true }: WinModalProps) {
  const game = useGameStore((s) => s.game);
  const loading = useGameStore((s) => s.loading);
  const error = useGameStore((s) => s.error);
  const newPuzzle = useGameStore((s) => s.newPuzzle);
  const goHome = useGameStore((s) => s.goHome);
  const stats = useStatsStore((s) => s.stats);

  if (game === null) return null;

  const bestMs = stats.tiers[game.tier].bestMs;

  return (
    <>
      <Modal title="Puzzle Complete!" open={open} onClose={NOOP}>
        <div className="flex flex-col gap-4">
          <dl className="grid grid-cols-3 gap-2 rounded-xl border border-ink/15 bg-ink/5 p-3 text-center text-sm">
            <div>
              <dt className="text-xs text-ink/75">Time</dt>
              <dd className="font-mono font-bold tabular-nums">
                {formatTime(game.elapsedMs)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-ink/75">Lives left</dt>
              <dd className="font-bold tabular-nums">
                {game.lives} of {START_LIVES}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-ink/75">Best</dt>
              <dd className="font-mono font-bold tabular-nums">
                {bestMs !== null
                  ? formatTime(bestMs)
                  : formatTime(game.elapsedMs)}
              </dd>
            </div>
          </dl>

          {error !== null && (
            <p
              role="alert"
              className="rounded-lg border border-danger-border bg-danger-bg px-3 py-2 text-sm text-danger-text"
            >
              {error}
            </p>
          )}

          <div className="flex flex-col gap-2">
            <button
              type="button"
              disabled={loading}
              onClick={() => void newPuzzle()}
              className="min-h-11 min-w-11 rounded-xl bg-accent px-4 text-sm font-bold text-ink-deep transition-colors hover:bg-accent/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-focus disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? 'Loading...' : 'Next puzzle'}
            </button>
            <button
              type="button"
              onClick={goHome}
              className="min-h-11 min-w-11 rounded-xl border border-ink/25 px-4 text-sm font-semibold text-ink transition-colors hover:bg-ink/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-focus"
            >
              Home
            </button>
          </div>
        </div>
      </Modal>
      <ConfettiBurst active={open} />
    </>
  );
}
