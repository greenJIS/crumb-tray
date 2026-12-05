import { useCallback, useEffect, useRef, useState } from 'react';
import { levelSeed } from '../../engine/prng.ts';
import { useAnnouncement } from '../../hooks/useAnnouncement.ts';
import { useGameFeedback } from '../../hooks/useGameFeedback.ts';
import { useGameKeys } from '../../hooks/useGameKeys.ts';
import { useReducedMotion } from '../../hooks/useReducedMotion.ts';
import { useTheme } from '../../hooks/useTheme.ts';
import { SCENE_FALLBACK_TEXT } from '../../lib/text.ts';
import { TIER_LABELS } from '../../lib/tierLabels.ts';
import {
  isFlatForced,
  isSceneBroken,
  markSceneBroken,
} from '../../lib/webgl.ts';
import { SPRINKLE_INTRO_MS } from '../../scene/model/constants.ts';
import {
  DEFAULT_TRAY_VIEW,
  type TrayView,
} from '../../scene/model/trayView.ts';
import { useGameStore } from '../../store/gameStore.ts';
import { useSettingsStore } from '../../store/settingsStore.ts';
import { Board } from '../Board.tsx';
import { HintBar } from '../HintBar.tsx';
import { Hud } from '../Hud.tsx';
import { FailModal } from '../modals/FailModal.tsx';
import { PauseModal } from '../modals/PauseModal.tsx';
import { SettingsModal } from '../modals/SettingsModal.tsx';
import { WinModal } from '../modals/WinModal.tsx';
import { SceneLayer } from '../SceneLayer.tsx';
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
  const updateSettings = useSettingsStore((s) => s.update);

  const [dragCells, setDragCells] = useState<readonly number[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [flatForced] = useState(() => isFlatForced(window.location.search));
  const [sceneReady, setSceneReady] = useState(false);
  const [sceneFailed, setSceneFailed] = useState(() => isSceneBroken());
  const [prevPaused, setPrevPaused] = useState(paused);
  const puzzleKey = game === null ? '' : `${game.tier}:${game.level}`;
  const [view, setView] = useState<TrayView>(DEFAULT_TRAY_VIEW);
  const [prevPuzzleKey, setPrevPuzzleKey] = useState(puzzleKey);
  const [winDelayDone, setWinDelayDone] = useState(false);
  const reducedMotion = useReducedMotion();
  const resolvedTheme = useTheme(settings.theme);
  const noticeTimerRef = useRef<number | null>(null);

  if (prevPaused !== paused) {
    setPrevPaused(paused);
    setSceneReady(false);
    setSceneFailed(isSceneBroken());
  }

  if (prevPuzzleKey !== puzzleKey) {
    setPrevPuzzleKey(puzzleKey);
    setView(DEFAULT_TRAY_VIEW);
  }

  const delayWin = game?.status === 'won' && sceneReady && !reducedMotion;
  if (!delayWin && winDelayDone) {
    setWinDelayDone(false);
  }

  useEffect(() => {
    if (!delayWin) return;
    const timer = window.setTimeout(() => {
      setWinDelayDone(true);
    }, SPRINKLE_INTRO_MS);
    return () => {
      window.clearTimeout(timer);
    };
  }, [delayWin]);

  const handleFirstFrame = useCallback(() => {
    setSceneReady(true);
  }, []);

  const handleSceneFailure = useCallback((reason: 'lost' | 'error') => {
    setSceneFailed(true);
    setSceneReady(false);
    if (reason === 'error') {
      markSceneBroken();
    }
  }, []);

  const handleSceneRestored = useCallback(() => {
    setSceneFailed(false);
  }, []);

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

  const handleLowFps = useCallback(() => {
    if (useSettingsStore.getState().settings.graphicsQuality === 'low') return;
    updateSettings({ graphicsQuality: 'low' });
    showNotice('Switched to Low graphics for smoother performance.');
  }, [updateSettings, showNotice]);

  const keysEnabled = game?.status === 'playing' && !paused && !settingsOpen;
  useGameKeys(keysEnabled, showNotice);
  useGameFeedback(game, hint, settings);
  const { text: announcementText, id: announcementId } = useAnnouncement(
    game,
    hint,
  );

  if (game === null) return null;

  const overlay = sceneReady && !paused && !sceneFailed;
  const sceneKey = `${game.tier}:${game.level}`;
  const seed = levelSeed(game.tier, game.level);
  const showFallback = !flatForced && (sceneFailed || isSceneBroken());
  const showWinModal = game.status === 'won' && (!delayWin || winDelayDone);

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
    <main className="min-h-full bg-surface text-ink">
      <div className="mx-auto flex w-full max-w-lg flex-col gap-4 p-4">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={goHome}
            className="min-h-11 min-w-11 rounded-xl border border-ink/25 px-3 text-sm font-semibold text-ink transition-colors hover:bg-ink/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-focus"
          >
            Home
          </button>
          <span className="text-sm font-bold text-ink">
            {TIER_LABELS[game.tier]} · #{game.level + 1}
          </span>
          <button
            type="button"
            onClick={handleOpenSettings}
            className="min-h-11 min-w-11 rounded-xl border border-ink/25 px-3 text-sm font-semibold text-ink transition-colors hover:bg-ink/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-focus"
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

        {showFallback && (
          <p
            role="status"
            className="rounded-xl border border-ink/20 bg-ink/5 px-3 py-2 text-center text-xs font-medium text-ink"
          >
            {SCENE_FALLBACK_TEXT}
          </p>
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
            visuals={overlay ? 'overlay' : 'full'}
            patterned={settings.colourblindPatterns}
            view={view}
            onViewChange={setView}
            canvas={
              flatForced ? undefined : (
                <SceneLayer
                  cells={game.cells}
                  regions={game.puzzle.regions}
                  size={game.puzzle.size}
                  status={game.status}
                  reducedMotion={reducedMotion}
                  theme={resolvedTheme}
                  quality={settings.graphicsQuality}
                  sceneKey={sceneKey}
                  seed={seed}
                  hidden={sceneFailed}
                  onFirstFrame={handleFirstFrame}
                  onFailure={handleSceneFailure}
                  onRestored={handleSceneRestored}
                  onLowFps={handleLowFps}
                />
              )
            }
            onTap={tapCell}
            onAlt={altCell}
            onPaint={paintCells}
            onPreview={setDragCells}
            onNotice={showNotice}
          />
        )}
      </div>

      <Toast message={notice} />

      <div role="status" aria-live="polite" className="sr-only">
        <span key={announcementId}>{announcementText}</span>
      </div>

      {settingsOpen ? (
        <SettingsModal onClose={() => setSettingsOpen(false)} />
      ) : showWinModal ? (
        <WinModal />
      ) : game.status === 'failed' ? (
        <FailModal />
      ) : paused ? (
        <PauseModal />
      ) : null}
    </main>
  );
}
