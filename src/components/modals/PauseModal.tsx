import { useState } from 'react';
import { useGameStore } from '../../store/gameStore.ts';
import { Modal } from '../Modal.tsx';

const NOOP = () => {};

export interface PauseModalProps {
  readonly open?: boolean;
}

export function PauseModal({ open = true }: PauseModalProps) {
  const loading = useGameStore((s) => s.loading);
  const error = useGameStore((s) => s.error);
  const resume = useGameStore((s) => s.resume);
  const retry = useGameStore((s) => s.retry);
  const newPuzzle = useGameStore((s) => s.newPuzzle);
  const goHome = useGameStore((s) => s.goHome);

  const [confirmAction, setConfirmAction] = useState<'restart' | 'new' | null>(
    null,
  );

  const handleRestart = () => {
    if (confirmAction !== 'restart') {
      setConfirmAction('restart');
      return;
    }
    setConfirmAction(null);
    retry();
  };

  const handleNewPuzzle = () => {
    if (confirmAction !== 'new') {
      setConfirmAction('new');
      return;
    }
    setConfirmAction(null);
    void newPuzzle();
  };

  return (
    <Modal title="Paused" open={open} onClose={loading ? NOOP : resume}>
      <div className="flex flex-col gap-3">
        {error !== null && (
          <p
            role="alert"
            className="rounded-lg border border-danger-border bg-danger-bg px-3 py-2 text-sm text-danger-text"
          >
            {error}
          </p>
        )}

        <button
          type="button"
          disabled={loading}
          onClick={resume}
          className="min-h-11 min-w-11 rounded-xl bg-accent px-4 text-sm font-bold text-ink-deep transition-colors hover:bg-accent/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-focus disabled:cursor-not-allowed disabled:opacity-60"
        >
          Resume
        </button>

        <button
          type="button"
          disabled={loading}
          onClick={handleRestart}
          className="min-h-11 min-w-11 rounded-xl border border-ink/25 px-4 text-sm font-semibold text-ink transition-colors hover:bg-ink/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-focus disabled:cursor-not-allowed disabled:opacity-60"
        >
          {confirmAction === 'restart' ? 'Confirm restart' : 'Restart'}
        </button>

        <button
          type="button"
          disabled={loading}
          onClick={handleNewPuzzle}
          className="min-h-11 min-w-11 rounded-xl border border-ink/25 px-4 text-sm font-semibold text-ink transition-colors hover:bg-ink/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-focus disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading
            ? 'Loading...'
            : confirmAction === 'new'
              ? 'Confirm new puzzle'
              : 'New puzzle'}
        </button>

        <button
          type="button"
          onClick={goHome}
          className="min-h-11 min-w-11 rounded-xl border border-ink/25 px-4 text-sm font-semibold text-ink transition-colors hover:bg-ink/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-focus"
        >
          Home
        </button>
      </div>
    </Modal>
  );
}
