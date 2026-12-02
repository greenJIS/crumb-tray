import { START_LIVES } from '../../game/types.ts';
import { formatTime } from '../../lib/tierLabels.ts';
import { useGameStore } from '../../store/gameStore.ts';
import { useStatsStore } from '../../store/statsStore.ts';
import { Modal } from '../Modal.tsx';

const NOOP = () => {};

export function WinModal() {
  const game = useGameStore((s) => s.game);
  const loading = useGameStore((s) => s.loading);
  const error = useGameStore((s) => s.error);
  const newPuzzle = useGameStore((s) => s.newPuzzle);
  const goHome = useGameStore((s) => s.goHome);
  const stats = useStatsStore((s) => s.stats);

  if (game === null) return null;

  const bestMs = stats.tiers[game.tier].bestMs;

  return (
    <Modal title="Puzzle Complete!" onClose={NOOP}>
      <div className="flex flex-col gap-4">
        <dl className="grid grid-cols-3 gap-2 rounded-xl border border-cocoa/15 bg-cocoa/5 p-3 text-center text-sm">
          <div>
            <dt className="text-xs text-cocoa/75">Time</dt>
            <dd className="font-mono font-bold tabular-nums">
              {formatTime(game.elapsedMs)}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-cocoa/75">Lives left</dt>
            <dd className="font-bold tabular-nums">
              {game.lives} of {START_LIVES}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-cocoa/75">Best</dt>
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
            className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-sm text-rose-800"
          >
            {error}
          </p>
        )}

        <div className="flex flex-col gap-2">
          <button
            type="button"
            disabled={loading}
            onClick={() => void newPuzzle()}
            className="min-h-11 min-w-11 rounded-xl bg-crust px-4 text-sm font-bold text-cocoa-deep transition-colors hover:bg-crust/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? 'Loading...' : 'Next puzzle'}
          </button>
          <button
            type="button"
            onClick={goHome}
            className="min-h-11 min-w-11 rounded-xl border border-cocoa/25 px-4 text-sm font-semibold text-cocoa transition-colors hover:bg-cocoa/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            Home
          </button>
        </div>
      </div>
    </Modal>
  );
}
