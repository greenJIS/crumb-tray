import { useCallback, useEffect, useRef, useState } from 'react';
import type { Hint } from '../../game/hints.ts';
import { useAnnouncement } from '../../hooks/useAnnouncement.ts';
import { useGameFeedback } from '../../hooks/useGameFeedback.ts';
import { useGameKeys } from '../../hooks/useGameKeys.ts';
import { useModalPresence } from '../../hooks/useModalPresence.ts';
import { useTheme } from '../../hooks/useTheme.ts';
import { NO_HINTS_LEFT_TEXT } from '../../lib/text.ts';
import { TIER_LABELS } from '../../lib/tierLabels.ts';
import { useGameStore } from '../../store/gameStore.ts';
import { useSettingsStore } from '../../store/settingsStore.ts';
import { Board } from '../Board.tsx';
import { HintBar } from '../HintBar.tsx';
import { HudDock, HudStatusStrip } from '../Hud.tsx';
import { FailModal } from '../modals/FailModal.tsx';
import { PauseModal } from '../modals/PauseModal.tsx';
import { SettingsModal } from '../modals/SettingsModal.tsx';
import { WinModal } from '../modals/WinModal.tsx';
import { Toast } from '../Toast.tsx';

const NOTICE_DURATION_MS = 2000;

const TOP_BUTTON_CLASS =
  'min-h-11 min-w-11 rounded-[13px] border border-tray-card-border bg-tray-pill px-3.5 text-sm font-bold text-ink shadow-[0_2px_0_var(--color-tray-pill-shadow)] transition-colors hover:bg-ink/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-focus';

const BASE_SHORTCUTS: readonly { key: string; label: string }[] = [
  { key: 'Arrows', label: 'Move' },
  { key: 'Space', label: 'Crumb' },
  { key: 'Enter', label: 'Cookie' },
  { key: 'M', label: 'Mode' },
  { key: 'U / Ctrl+Z', label: 'Undo' },
  { key: 'H', label: 'Hint' },
];

export function GameScreen() {
  const game = useGameStore((s) => s.game);
  const hint = useGameStore((s) => s.hint);
  const paused = useGameStore((s) => s.paused);
  const lastEvent = useGameStore((s) => s.lastEvent);
  const crumbAt = useGameStore((s) => s.crumbAt);
  const cookieAt = useGameStore((s) => s.cookieAt);
  const tapCell = useGameStore((s) => s.tapCell);
  const altCell = useGameStore((s) => s.altCell);
  const applyHint = useGameStore((s) => s.applyHint);
  const closeHint = useGameStore((s) => s.closeHint);
  const togglePause = useGameStore((s) => s.togglePause);
  const goHome = useGameStore((s) => s.goHome);
  const settings = useSettingsStore((s) => s.settings);

  const [notice, setNotice] = useState<string | null>(null);
  const [emptyHintOpen, setEmptyHintOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const noticeTimerRef = useRef<number | null>(null);
  const emptyHintTimerRef = useRef<number | null>(null);

  useTheme(settings.theme);

  const clearNoticeTimer = useCallback(() => {
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current);
      noticeTimerRef.current = null;
    }
  }, []);

  const clearEmptyHintTimer = useCallback(() => {
    if (emptyHintTimerRef.current !== null) {
      window.clearTimeout(emptyHintTimerRef.current);
      emptyHintTimerRef.current = null;
    }
  }, []);

  useEffect(
    () => () => {
      clearNoticeTimer();
      clearEmptyHintTimer();
    },
    [clearNoticeTimer, clearEmptyHintTimer],
  );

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

  const showEmptyHintsTooltip = useCallback(() => {
    clearEmptyHintTimer();
    setEmptyHintOpen(true);
    emptyHintTimerRef.current = window.setTimeout(() => {
      emptyHintTimerRef.current = null;
      setEmptyHintOpen(false);
    }, NOTICE_DURATION_MS);
  }, [clearEmptyHintTimer]);

  const handleCloseHintBubble = useCallback(() => {
    clearEmptyHintTimer();
    setEmptyHintOpen(false);
    if (hint !== null) {
      closeHint();
    }
  }, [clearEmptyHintTimer, closeHint, hint]);

  if (
    emptyHintOpen &&
    (paused || hint !== null || (game !== null && game.hintsLeft > 0))
  ) {
    setEmptyHintOpen(false);
  }

  const effectiveEmptyHintOpen =
    emptyHintOpen &&
    !paused &&
    hint === null &&
    game !== null &&
    game.hintsLeft <= 0;
  const hintOpen =
    game !== null && !paused && (hint !== null || effectiveEmptyHintOpen);
  const canApplyStepHint =
    hintOpen && hint !== null && hint.kind === 'step' && game.hintsLeft > 0;
  const keysEnabled = game?.status === 'playing' && !paused && !settingsOpen;
  useGameKeys(keysEnabled, showNotice, {
    onEmptyHints: showEmptyHintsTooltip,
    hintOpen,
    onDismissHint: handleCloseHintBubble,
  });
  useGameFeedback(game, hint, settings);
  const { text: announcementText, id: announcementId } = useAnnouncement(
    game,
    hint,
  );

  const [renderedHint, setRenderedHint] = useState<Hint | null>(hint);
  if (hint !== null && hint !== renderedHint) {
    setRenderedHint(hint);
  } else if (hint === null && emptyHintOpen && renderedHint !== null) {
    setRenderedHint(null);
  }

  const winOpen = game !== null && !settingsOpen && game.status === 'won';
  const failOpen = game !== null && !settingsOpen && game.status === 'failed';
  const pauseOpen =
    game !== null && !settingsOpen && game.status === 'playing' && paused;

  const showHint = useModalPresence(hintOpen);
  if (!showHint && hint === null && renderedHint !== null) {
    setRenderedHint(null);
  }
  const showSettings = useModalPresence(settingsOpen);
  const showWin = useModalPresence(winOpen);
  const showFail = useModalPresence(failOpen);
  const showPause = useModalPresence(pauseOpen);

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

  const levelLabel = `${TIER_LABELS[game.tier]} · #${game.level + 1}`;
  const stageWidthClass =
    'lg:max-w-[min(520px,max(340px,calc(100dvh-16.5rem)))]';

  const footerShortcuts: readonly { key: string; label: string }[] = [
    ...BASE_SHORTCUTS,
    ...(canApplyStepHint ? [{ key: 'A', label: 'Apply' }] : []),
    hintOpen
      ? { key: 'Esc', label: 'Close hint' }
      : { key: 'Esc / P', label: 'Pause' },
  ];

  return (
    <main className="flex min-h-dvh flex-col bg-cafe-gingham text-ink">
      <header className="w-full border-tray-card-border bg-tray-card/45 pt-[max(0.75rem,env(safe-area-inset-top))] pr-[max(1rem,env(safe-area-inset-right))] pb-2.5 pl-[max(1rem,env(safe-area-inset-left))] lg:border-b lg:px-6 lg:py-2.5">
        <div className="mx-auto flex w-full max-w-lg flex-wrap items-center justify-between gap-2 lg:max-w-5xl">
          <button type="button" onClick={goHome} className={TOP_BUTTON_CLASS}>
            Home
          </button>
          <div className="order-last flex w-full justify-center sm:order-0 sm:w-auto">
            <span className="rounded-full border border-tray-card-border bg-tray-pill px-4 py-1 text-sm font-bold text-ink">
              {levelLabel}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={togglePause}
              className={TOP_BUTTON_CLASS}
            >
              Pause
            </button>
            <button
              type="button"
              onClick={handleOpenSettings}
              className={TOP_BUTTON_CLASS}
            >
              Settings
            </button>
          </div>
        </div>
      </header>

      <div className="flex flex-1 flex-col justify-center pt-1.5 pr-[max(1rem,env(safe-area-inset-right))] pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] lg:py-4">
        <div
          className={`mx-auto flex w-full max-w-lg flex-col gap-3 [@media(orientation:landscape)_and_(max-height:500px)]:grid [@media(orientation:landscape)_and_(max-height:500px)]:max-w-4xl [@media(orientation:landscape)_and_(max-height:500px)]:grid-cols-[minmax(0,1fr)_280px] [@media(orientation:landscape)_and_(max-height:500px)]:items-center [@media(orientation:landscape)_and_(max-height:500px)]:gap-x-4 [@media(orientation:landscape)_and_(max-height:500px)]:gap-y-2 ${stageWidthClass}`}
        >
          <div className="w-full [@media(orientation:landscape)_and_(max-height:500px)]:col-start-2 [@media(orientation:landscape)_and_(max-height:500px)]:row-start-1 [@media(orientation:landscape)_and_(max-height:500px)]:self-end">
            <HudStatusStrip />
          </div>

          <div className="mx-auto w-full max-w-[min(100%,calc(100dvh-16.5rem))] lg:max-w-none [@media(orientation:landscape)_and_(max-height:500px)]:col-start-1 [@media(orientation:landscape)_and_(max-height:500px)]:row-span-3 [@media(orientation:landscape)_and_(max-height:500px)]:row-start-1 [@media(orientation:landscape)_and_(max-height:500px)]:max-w-[calc(100dvh-6rem)]">
            {!paused && (
              <Board
                game={game}
                hintCells={hint?.cells ?? []}
                conflictCells={conflictCells}
                onCrumb={crumbAt}
                onCookie={cookieAt}
                placementMode={settings.placementMode}
                patterned={settings.colourblindPatterns}
                onTap={tapCell}
                onAlt={altCell}
                onNotice={showNotice}
              />
            )}
          </div>

          <div className="relative w-full [@media(orientation:landscape)_and_(max-height:500px)]:col-start-2 [@media(orientation:landscape)_and_(max-height:500px)]:row-start-3 [@media(orientation:landscape)_and_(max-height:500px)]:self-start">
            {showHint && (
              <div className="pointer-events-none absolute inset-x-0 bottom-full z-30 mb-2.5">
                <HintBar
                  hint={renderedHint}
                  hintsLeft={game.hintsLeft}
                  size={game.puzzle.size}
                  emptyMessage={NO_HINTS_LEFT_TEXT}
                  open={hintOpen}
                  showCaret
                  onApply={applyHint}
                  onClose={handleCloseHintBubble}
                />
              </div>
            )}
            <HudDock
              onNotice={showNotice}
              onEmptyHints={showEmptyHintsTooltip}
            />
          </div>

          <ul className="hidden flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs font-medium text-ink/75 lg:flex [@media(max-height:500px)]:hidden">
            {footerShortcuts.map((item) => (
              <li key={item.key} className="flex items-center gap-1.5">
                <kbd className="rounded-md border border-tray-card-border bg-tray-pill px-1.5 py-0.5 font-sans text-[11px] font-bold text-ink shadow-[0_1px_0_var(--color-tray-pill-shadow)]">
                  {item.key}
                </kbd>
                <span>{item.label}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <Toast message={notice} />

      <div role="status" aria-live="polite" className="sr-only">
        <span key={announcementId}>{announcementText}</span>
      </div>

      {showSettings && (
        <SettingsModal
          open={settingsOpen}
          onClose={() => setSettingsOpen(false)}
        />
      )}
      {showWin && <WinModal open={winOpen} />}
      {showFail && <FailModal open={failOpen} />}
      {showPause && <PauseModal open={pauseOpen} />}
    </main>
  );
}
