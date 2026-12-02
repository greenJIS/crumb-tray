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
    <main className="min-h-full bg-cream text-cocoa">
      <div className="mx-auto flex w-full max-w-lg flex-col gap-4 p-4">
        <header className="flex items-center justify-between gap-2">
          <h1 className="text-2xl font-bold tracking-tight text-cocoa">
            How to Play
          </h1>
          <button
            type="button"
            onClick={handleFinish}
            className="min-h-11 min-w-11 rounded-xl border border-cocoa/25 px-4 text-sm font-semibold text-cocoa transition-colors hover:bg-cocoa/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            Skip
          </button>
        </header>

        <p
          role="status"
          className="rounded-xl border border-crust/40 bg-crust/15 px-4 py-3 text-sm font-medium text-cocoa"
        >
          {message ?? step.text}
        </p>

        <Board
          game={game}
          hintCells={hintCells}
          conflictCells={EMPTY_CELLS}
          dragCells={EMPTY_CELLS}
          onCrumb={handleCrumb}
          onCookie={handleCookie}
          onTap={handleCrumb}
          onAlt={handleCookie}
          onNotice={NOOP}
          placementMode="both"
          visuals="full"
          patterned={settings.colourblindPatterns}
        />

        {done && (
          <button
            type="button"
            onClick={handleFinish}
            className="min-h-11 min-w-11 rounded-xl bg-crust px-4 text-sm font-bold text-cocoa-deep transition-colors hover:bg-crust/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            Done
          </button>
        )}
      </div>
    </main>
  );
}
