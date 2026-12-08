import { useState } from 'react';
import { TIER_IDS, type TierId } from '../../engine/index.ts';
import { START_LIVES } from '../../game/types.ts';
import { getTierUnlockStatus } from '../../game/stats.ts';
import { useModalPresence } from '../../hooks/useModalPresence.ts';
import {
  formatTime,
  sizeRangeText,
  TIER_LABELS,
} from '../../lib/tierLabels.ts';
import { useGameStore } from '../../store/gameStore.ts';
import { useStatsStore } from '../../store/statsStore.ts';
import { useTutorialStore } from '../../store/tutorialStore.ts';
import { SettingsModal } from '../modals/SettingsModal.tsx';

const HERO_TRAY_TILES = [
  { colorClass: 'bg-region-0', cookie: false },
  { colorClass: 'bg-region-2', cookie: true },
  { colorClass: 'bg-region-3', cookie: false },
  { colorClass: 'bg-region-0', cookie: true },
  { colorClass: 'bg-region-4', cookie: false },
  { colorClass: 'bg-region-3', cookie: false },
] as const;

const TIER_SWATCHES: Record<TierId, string> = {
  easy: 'bg-region-0',
  medium: 'bg-region-3',
  hard: 'bg-region-2',
  expert: 'bg-region-4',
  master: 'bg-region-7',
};

const PILL_BUTTON_CLASS =
  'min-h-11 min-w-11 rounded-[13px] border border-tray-card-border bg-tray-pill px-4 text-sm font-bold text-ink shadow-[0_2px_0_var(--color-tray-pill-shadow)] transition-colors hover:bg-ink/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-focus';

export function HomeScreen({
  onStartTutorial,
}: {
  onStartTutorial: () => void;
}) {
  const game = useGameStore((s) => s.game);
  const loading = useGameStore((s) => s.loading);
  const error = useGameStore((s) => s.error);
  const start = useGameStore((s) => s.start);
  const resume = useGameStore((s) => s.resume);
  const stats = useStatsStore((s) => s.stats);
  const seen = useTutorialStore((s) => s.seen);
  const markSeen = useTutorialStore((s) => s.markSeen);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const showSettings = useModalPresence(settingsOpen);

  const canContinue = game !== null && game.status === 'playing';
  const showOffer = !seen && !canContinue;

  return (
    <main className="flex min-h-dvh flex-col bg-cookie-wallpaper pt-[max(1.5rem,env(safe-area-inset-top))] pr-[max(1rem,env(safe-area-inset-right))] pb-[max(1.5rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] text-ink">
      <div className="m-auto w-full max-w-md lg:max-w-4xl">
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(270px,330px)_minmax(0,1fr)] lg:items-center lg:gap-8">
          <div className="flex flex-col gap-4">
            <header className="flex flex-col gap-4 rounded-2xl border border-tray-card-border bg-tray-card p-5 shadow-xs">
              <div className="flex items-center gap-3.5">
                <div
                  aria-hidden="true"
                  className="grid shrink-0 grid-cols-3 gap-1 rounded-xl border-2 border-tray-rim bg-tray-wood p-1.5 shadow-sm"
                >
                  {HERO_TRAY_TILES.map((tile, idx) => (
                    <span
                      key={idx}
                      className={`flex size-4 items-center justify-center rounded-sm border border-cocoa-deep/20 ${tile.colorClass}`}
                    >
                      {tile.cookie && (
                        <span className="size-2 rounded-full bg-cocoa-deep" />
                      )}
                    </span>
                  ))}
                </div>
                <div className="flex flex-col">
                  <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
                    Crumb Tray
                  </h1>
                  <p className="text-xs text-ink/80">
                    One cookie per row, column &amp; region
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setSettingsOpen(true)}
                  className={PILL_BUTTON_CLASS}
                >
                  Settings
                </button>
                <button
                  type="button"
                  onClick={onStartTutorial}
                  className={PILL_BUTTON_CLASS}
                >
                  How to Play
                </button>
              </div>
            </header>

            {loading && (
              <p
                role="status"
                className="rounded-xl border border-accent bg-tray-card px-4 py-3 text-sm font-semibold text-ink shadow-xs"
              >
                Loading puzzle...
              </p>
            )}

            {error !== null && (
              <p
                role="alert"
                className="rounded-xl border border-danger-border bg-danger-bg px-4 py-3 text-sm font-medium text-danger-text"
              >
                {error}
              </p>
            )}

            {canContinue && (
              <section
                aria-label="Continue saved game"
                className="flex flex-col gap-3 rounded-2xl border-2 border-accent bg-tray-card p-4 shadow-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-base font-bold text-ink">
                    {TIER_LABELS[game.tier]}
                  </span>
                  <span className="rounded-full bg-ink/10 px-2.5 py-0.5 text-xs font-semibold text-ink">
                    {game.puzzle.size}x{game.puzzle.size}
                  </span>
                </div>
                <div className="flex items-center justify-between text-sm text-ink/85 tabular-nums">
                  <span>{formatTime(game.elapsedMs)}</span>
                  <span>
                    Lives: {game.lives} of {START_LIVES}
                  </span>
                </div>
                <button
                  type="button"
                  disabled={loading}
                  onClick={resume}
                  className="min-h-11 min-w-11 rounded-xl bg-accent px-4 text-sm font-bold text-ink-deep transition-colors hover:bg-accent/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-focus disabled:cursor-not-allowed disabled:opacity-60"
                >
                  Continue
                </button>
              </section>
            )}

            {showOffer && (
              <section
                aria-labelledby="tutorial-offer-heading"
                className="flex flex-col gap-3 rounded-2xl border-2 border-accent bg-tray-card p-4 shadow-xs"
              >
                <div className="flex flex-col gap-1">
                  <h2
                    id="tutorial-offer-heading"
                    className="text-base font-bold text-ink"
                  >
                    New to Crumb Tray?
                  </h2>
                  <p className="text-sm text-ink/85">
                    Learn cookies, crumbs, and the no-touch rule in a quick
                    walkthrough.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={onStartTutorial}
                    className="min-h-11 min-w-11 flex-1 rounded-xl bg-accent px-4 text-sm font-bold text-ink-deep transition-colors hover:bg-accent/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-focus"
                  >
                    Start
                  </button>
                  <button
                    type="button"
                    onClick={markSeen}
                    className="min-h-11 min-w-11 rounded-xl border border-ink/25 px-4 text-sm font-semibold text-ink transition-colors hover:bg-ink/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-focus"
                  >
                    Not now
                  </button>
                </div>
              </section>
            )}
          </div>

          <section
            aria-label="Difficulty tiers"
            className="flex flex-col gap-2.5"
          >
            {TIER_IDS.map((tier, tierIndex) => {
              const tierStats = stats.tiers[tier];
              const unlock = getTierUnlockStatus(stats, tier);
              const tierLabel = TIER_LABELS[tier];
              const rangeLabel = sizeRangeText(tier);
              return (
                <button
                  key={tier}
                  type="button"
                  disabled={loading || !unlock.unlocked}
                  aria-label={`${tierLabel}, ${rangeLabel}, difficulty ${tierIndex + 1} of ${TIER_IDS.length}${unlock.unlocked ? '' : ', locked'}`}
                  onClick={() => void start(tier)}
                  className="flex min-h-11 min-w-11 items-center justify-between gap-3 rounded-2xl border border-tray-card-border bg-tray-card px-4 py-3 text-left shadow-[0_2px_0_var(--color-tray-pill-shadow)] transition-colors hover:bg-tray-pill focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-focus disabled:cursor-not-allowed disabled:opacity-65"
                >
                  <div className="flex items-center gap-3">
                    <span
                      aria-hidden="true"
                      className={`size-4 shrink-0 rounded-sm border border-cocoa-deep/25 ${TIER_SWATCHES[tier]}`}
                    />
                    <div className="flex flex-col gap-0.5">
                      <span className="text-base font-bold text-ink">
                        {tierLabel}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-ink/75">
                          {rangeLabel}
                        </span>
                        <span
                          aria-hidden="true"
                          className="flex items-center gap-1"
                        >
                          {TIER_IDS.map((dotTier, dotIdx) => (
                            <span
                              key={dotTier}
                              className={`size-1.5 rounded-full ${
                                dotIdx <= tierIndex ? 'bg-accent' : 'bg-ink/20'
                              }`}
                            />
                          ))}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-end gap-2 text-xs font-bold text-ink tabular-nums">
                    {unlock.unlocked ? (
                      <>
                        <span className="rounded-full border border-tray-card-border bg-tray-pill px-2.5 py-0.5">
                          Solved: {tierStats.solved}
                        </span>
                        <span className="rounded-full border border-tray-card-border bg-tray-pill px-2.5 py-0.5">
                          Streak: {tierStats.streak}
                        </span>
                      </>
                    ) : (
                      <span className="rounded-full border border-tray-card-border bg-tray-pill px-2.5 py-0.5 text-ink/80">
                        Unlock:{' '}
                        {Math.min(unlock.currentWins, unlock.requiredWins)}/
                        {unlock.requiredWins}{' '}
                        {unlock.requiredTier !== null
                          ? TIER_LABELS[unlock.requiredTier]
                          : ''}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </section>
        </div>
      </div>

      {showSettings && (
        <SettingsModal
          open={settingsOpen}
          onClose={() => setSettingsOpen(false)}
          onReplayTutorial={() => {
            setSettingsOpen(false);
            onStartTutorial();
          }}
        />
      )}
    </main>
  );
}
