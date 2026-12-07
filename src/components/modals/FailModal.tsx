import { useGameStore } from '../../store/gameStore.ts';
import { Modal } from '../Modal.tsx';

const NOOP = () => {};

export interface FailModalProps {
  readonly open?: boolean;
}

export function FailModal({ open = true }: FailModalProps) {
  const game = useGameStore((s) => s.game);
  const loading = useGameStore((s) => s.loading);
  const error = useGameStore((s) => s.error);
  const retry = useGameStore((s) => s.retry);
  const newPuzzle = useGameStore((s) => s.newPuzzle);
  const goHome = useGameStore((s) => s.goHome);

  if (game === null) return null;

  return (
    <Modal title="Out of Lives" open={open} onClose={NOOP}>
      <div className="flex flex-col gap-4">
        <p className="text-sm text-ink/85">
          All three lives are gone. Retry this tray from the start or try a new
          puzzle.
        </p>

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
            onClick={retry}
            className="min-h-11 min-w-11 rounded-xl bg-accent px-4 text-sm font-bold text-ink-deep transition-colors hover:bg-accent/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-focus disabled:cursor-not-allowed disabled:opacity-60"
          >
            Retry
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => void newPuzzle()}
            className="min-h-11 min-w-11 rounded-xl border border-ink/25 px-4 text-sm font-semibold text-ink transition-colors hover:bg-ink/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-focus disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? 'Loading...' : 'New puzzle'}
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
  );
}
