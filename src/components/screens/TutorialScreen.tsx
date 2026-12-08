import { useCallback, useEffect } from 'react';
import { useGameFeedback } from '../../hooks/useGameFeedback.ts';
import { useSettingsStore } from '../../store/settingsStore.ts';
import { useTutorialStore } from '../../store/tutorialStore.ts';
import { useTutorial } from '../../tutorial/useTutorial.ts';
import { Board } from '../Board.tsx';

const EMPTY_CELLS: readonly number[] = [];
const NOOP = () => {};

export function TutorialScreen({ onExit }: { onExit: () => void }) {
  const { step, game, message, send, done } = useTutorial();
  const settings = useSettingsStore((s) => s.settings);
  useGameFeedback(game, null, settings);
  const markSeen = useTutorialStore((s) => s.markSeen);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onExit();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onExit]);

  const handleFinish = () => {
    markSeen();
    onExit();
  };

  const handleCrumb = useCallback(
    (cell: number) => send({ action: 'crumb', cell }),
    [send],
  );

  const handleCookie = useCallback(
    (cell: number) => send({ action: 'cookie', cell }),
    [send],
  );

  const hintCells = step.allow !== null ? [step.allow.cell] : EMPTY_CELLS;

  return (
    <main className="min-h-dvh bg-cafe-gingham pt-[max(0.75rem,env(safe-area-inset-top))] pr-[max(1rem,env(safe-area-inset-right))] pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] text-ink">
      <div className="mx-auto flex w-full max-w-lg flex-col gap-4 py-2">
        <header className="flex items-center justify-between gap-2">
          <h1 className="text-2xl font-bold tracking-tight text-ink">
            How to Play
          </h1>
          <button
            type="button"
            onClick={handleFinish}
            className="min-h-11 min-w-11 rounded-[13px] border border-tray-card-border bg-tray-pill px-4 text-sm font-bold text-ink shadow-[0_2px_0_var(--color-tray-pill-shadow)] transition-colors hover:bg-ink/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-focus"
          >
            Skip
          </button>
        </header>

        <p
          role="status"
          className="rounded-xl border border-accent bg-tray-card px-4 py-3 text-sm font-medium text-ink shadow-xs"
        >
          {message ?? step.text}
        </p>

        <Board
          game={game}
          hintCells={hintCells}
          conflictCells={EMPTY_CELLS}
          onCrumb={handleCrumb}
          onCookie={handleCookie}
          onTap={handleCrumb}
          onAlt={handleCookie}
          onNotice={NOOP}
          placementMode="both"
          patterned={settings.colourblindPatterns}
        />

        {done && (
          <button
            type="button"
            onClick={handleFinish}
            className="min-h-11 min-w-11 rounded-xl bg-accent px-4 text-sm font-bold text-ink-deep transition-colors hover:bg-accent/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-focus"
          >
            Done
          </button>
        )}
      </div>
    </main>
  );
}
