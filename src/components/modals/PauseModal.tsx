import { useState } from 'react';
import { useGameStore } from '../../store/gameStore.ts';
import { Modal } from '../Modal.tsx';

const NOOP = () => {};

export function PauseModal() {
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
    <Modal title="Paused" onClose={loading ? NOOP : resume}>
      <div className="flex flex-col gap-3">
        {error !== null && (
          <p
            role="alert"
            className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-sm text-rose-800"
          >
            {error}
          </p>
        )}

        <button
          type="button"
          disabled={loading}
          onClick={resume}
          className="min-h-11 min-w-11 rounded-xl bg-crust px-4 text-sm font-bold text-cocoa-deep transition-colors hover:bg-crust/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:cursor-not-allowed disabled:opacity-60"
        >
          Resume
        </button>

        <button
          type="button"
          disabled={loading}
          onClick={handleRestart}
          className="min-h-11 min-w-11 rounded-xl border border-cocoa/25 px-4 text-sm font-semibold text-cocoa transition-colors hover:bg-cocoa/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:cursor-not-allowed disabled:opacity-60"
        >
          {confirmAction === 'restart' ? 'Confirm restart' : 'Restart'}
        </button>

        <button
          type="button"
          disabled={loading}
          onClick={handleNewPuzzle}
          className="min-h-11 min-w-11 rounded-xl border border-cocoa/25 px-4 text-sm font-semibold text-cocoa transition-colors hover:bg-cocoa/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:cursor-not-allowed disabled:opacity-60"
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
          className="min-h-11 min-w-11 rounded-xl border border-cocoa/25 px-4 text-sm font-semibold text-cocoa transition-colors hover:bg-cocoa/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          Home
        </button>
      </div>
    </Modal>
  );
}
