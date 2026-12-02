import { useGameStore } from '../../store/gameStore.ts';
import { Modal } from '../Modal.tsx';

const NOOP = () => {};

export function FailModal() {
  const game = useGameStore((s) => s.game);
  const loading = useGameStore((s) => s.loading);
  const error = useGameStore((s) => s.error);
  const retry = useGameStore((s) => s.retry);
  const newPuzzle = useGameStore((s) => s.newPuzzle);
  const goHome = useGameStore((s) => s.goHome);

  if (game === null) return null;

  return (
    <Modal title="Out of Lives" onClose={NOOP}>
      <div className="flex flex-col gap-4">
        <p className="text-sm text-cocoa/85">
          All three lives are gone. Retry this tray from the start or try a new
          puzzle.
        </p>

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
            onClick={retry}
            className="min-h-11 min-w-11 rounded-xl bg-crust px-4 text-sm font-bold text-cocoa-deep transition-colors hover:bg-crust/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:cursor-not-allowed disabled:opacity-60"
          >
            Retry
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => void newPuzzle()}
            className="min-h-11 min-w-11 rounded-xl border border-cocoa/25 px-4 text-sm font-semibold text-cocoa transition-colors hover:bg-cocoa/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? 'Loading...' : 'New puzzle'}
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
