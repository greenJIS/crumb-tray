import { useState } from 'react';
import { TIER_IDS } from '../../engine/index.ts';
import { START_LIVES } from '../../game/types.ts';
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
    <main className="min-h-full bg-surface text-ink">
      <div className="mx-auto flex w-full max-w-lg flex-col gap-6 px-4 py-6">
        <header className="flex items-center justify-between gap-4">
          <h1 className="text-3xl font-bold tracking-tight text-ink">
            Crumb Tray
          </h1>
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="min-h-11 min-w-11 rounded-xl border border-ink/25 px-4 text-sm font-semibold text-ink transition-colors hover:bg-ink/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-focus"
          >
            Settings
          </button>
        </header>

        {loading && (
          <p
            role="status"
            className="rounded-xl border border-accent/40 bg-accent/15 px-4 py-3 text-sm font-semibold text-ink"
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
            className="flex flex-col gap-3 rounded-2xl border-2 border-accent bg-accent/15 p-4"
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
            className="flex flex-col gap-3 rounded-2xl border-2 border-accent bg-accent/15 p-4"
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
                className="min-h-11 min-w-11 rounded-xl bg-accent px-4 text-sm font-bold text-ink-deep transition-colors hover:bg-accent/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-focus"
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

        <section aria-label="Difficulty tiers" className="flex flex-col gap-3">
          {TIER_IDS.map((tier) => {
            const tierStats = stats.tiers[tier];
            return (
              <button
                key={tier}
                type="button"
                disabled={loading}
                onClick={() => void start(tier)}
                className="flex min-h-11 min-w-11 items-center justify-between gap-3 rounded-2xl border border-ink/20 bg-surface px-4 py-3 text-left shadow-xs transition-colors hover:bg-ink/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-focus disabled:cursor-not-allowed disabled:opacity-60"
              >
                <div className="flex flex-col">
                  <span className="text-base font-bold text-ink">
                    {TIER_LABELS[tier]}
                  </span>
                  <span className="text-xs text-ink/75">
                    {sizeRangeText(tier)}
                  </span>
                </div>
                <div className="flex flex-col items-end text-xs text-ink/85 tabular-nums">
                  <span>Solved: {tierStats.solved}</span>
                  <span>
                    Best:{' '}
                    {tierStats.bestMs !== null
                      ? formatTime(tierStats.bestMs)
                      : '—'}
                  </span>
                </div>
              </button>
            );
          })}
        </section>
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
