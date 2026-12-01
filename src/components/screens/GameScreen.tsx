import { useCallback, useEffect, useRef, useState } from 'react';
import { useGameKeys } from '../../hooks/useGameKeys.ts';
import { TIER_LABELS } from '../../lib/tierLabels.ts';
import { useGameStore } from '../../store/gameStore.ts';
import { useSettingsStore } from '../../store/settingsStore.ts';
import { Board } from '../Board.tsx';
import { HintBar } from '../HintBar.tsx';
import { Hud } from '../Hud.tsx';
import { FailModal } from '../modals/FailModal.tsx';
import { PauseModal } from '../modals/PauseModal.tsx';
import { SettingsModal } from '../modals/SettingsModal.tsx';
import { WinModal } from '../modals/WinModal.tsx';
import { Toast } from '../Toast.tsx';

const NOTICE_DURATION_MS = 2000;

export function GameScreen() {
  const game = useGameStore((s) => s.game);
  const hint = useGameStore((s) => s.hint);
  const paused = useGameStore((s) => s.paused);
  const lastEvent = useGameStore((s) => s.lastEvent);
  const crumbAt = useGameStore((s) => s.crumbAt);
  const cookieAt = useGameStore((s) => s.cookieAt);
  const tapCell = useGameStore((s) => s.tapCell);
  const altCell = useGameStore((s) => s.altCell);
  const paintCells = useGameStore((s) => s.paintCells);
  const applyHint = useGameStore((s) => s.applyHint);
  const closeHint = useGameStore((s) => s.closeHint);
  const togglePause = useGameStore((s) => s.togglePause);
  const goHome = useGameStore((s) => s.goHome);
  const settings = useSettingsStore((s) => s.settings);

  const [dragCells, setDragCells] = useState<readonly number[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const noticeTimerRef = useRef<number | null>(null);

  const clearNoticeTimer = useCallback(() => {
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current);
      noticeTimerRef.current = null;
    }
  }, []);

  useEffect(() => clearNoticeTimer, [clearNoticeTimer]);

  const showNotice = useCallback(
    (message: string) => {
      clearNoticeTimer();
      setNotice(message);
      noticeTimerRef.current = window.setTimeout(() => {
        noticeTimerRef.current = null;
        setNotice(null);
      }, NOTICE_DURATION_MS);
    },
    [clearNoticeTimer],
  );

  const keysEnabled = game?.status === 'playing' && !paused && !settingsOpen;
  useGameKeys(keysEnabled, showNotice);

  if (game === null) return null;

  const conflictSet = new Set<number>();
  if (
    settings.showConflicts &&
    lastEvent !== null &&
    lastEvent.kind === 'wrong'
  ) {
    conflictSet.add(lastEvent.cell);
    for (const violation of lastEvent.conflicts) {
      for (const cell of violation.cells) {
        conflictSet.add(cell);
      }
    }
  }
  const conflictCells = Array.from(conflictSet);

  const handleOpenSettings = () => {
    if (game.status === 'playing' && !paused) {
      togglePause();
    }
    setSettingsOpen(true);
  };

  return (
    <main className="min-h-full bg-cream text-cocoa">
      <div className="mx-auto flex w-full max-w-lg flex-col gap-4 p-4">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={goHome}
            className="min-h-11 min-w-11 rounded-xl border border-cocoa/25 px-3 text-sm font-semibold text-cocoa transition-colors hover:bg-cocoa/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cocoa"
          >
            Home
          </button>
          <span className="text-sm font-bold text-cocoa">
            {TIER_LABELS[game.tier]} · #{game.level + 1}
          </span>
          <button
            type="button"
            onClick={handleOpenSettings}
            className="min-h-11 min-w-11 rounded-xl border border-cocoa/25 px-3 text-sm font-semibold text-cocoa transition-colors hover:bg-cocoa/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cocoa"
          >
            Settings
          </button>
        </div>

        <Hud onNotice={showNotice} />

        {hint !== null && !paused && (
          <HintBar
            hint={hint}
            hintsLeft={game.hintsLeft}
            size={game.puzzle.size}
            onApply={applyHint}
            onClose={closeHint}
          />
        )}

        {!paused && (
          <Board
            game={game}
            hintCells={hint?.cells ?? []}
            conflictCells={conflictCells}
            dragCells={dragCells}
            onCrumb={crumbAt}
            onCookie={cookieAt}
            placementMode={settings.placementMode}
            onTap={tapCell}
            onAlt={altCell}
            onPaint={paintCells}
            onPreview={setDragCells}
            onNotice={showNotice}
          />
        )}
      </div>

      <Toast message={notice} />

      {settingsOpen ? (
        <SettingsModal onClose={() => setSettingsOpen(false)} />
      ) : game.status === 'won' ? (
        <WinModal />
      ) : game.status === 'failed' ? (
        <FailModal />
      ) : paused ? (
        <PauseModal />
      ) : null}
    </main>
  );
}
