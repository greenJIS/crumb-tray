import { useState } from 'react';
import { TIER_IDS } from '../../engine/index.ts';
import type { PlacementMode } from '../../game/settings.ts';
import { formatTime, TIER_LABELS } from '../../lib/tierLabels.ts';
import { useSettingsStore } from '../../store/settingsStore.ts';
import { useStatsStore } from '../../store/statsStore.ts';
import { Modal } from '../Modal.tsx';

export interface SettingsModalProps {
  readonly onClose: () => void;
  readonly onReplayTutorial?: () => void;
}

const PLACEMENT_OPTIONS: readonly { value: PlacementMode; label: string }[] = [
  { value: 'both', label: 'Both' },
  { value: 'double', label: 'Double tap' },
  { value: 'long', label: 'Long press' },
];

interface ToggleItem {
  readonly key:
    | 'autoCrumbs'
    | 'autoCrumbsRegion'
    | 'showConflicts'
    | 'showTimer'
    | 'colourblindPatterns';
  readonly label: string;
}

const TOGGLE_ITEMS: readonly ToggleItem[] = [
  { key: 'autoCrumbs', label: 'Auto-crumbs' },
  { key: 'autoCrumbsRegion', label: 'Auto-crumbs region' },
  { key: 'showConflicts', label: 'Show conflicts' },
  { key: 'showTimer', label: 'Show timer' },
  { key: 'colourblindPatterns', label: 'Colourblind patterns' },
];

export function SettingsModal({
  onClose,
  onReplayTutorial,
}: SettingsModalProps) {
  const settings = useSettingsStore((s) => s.settings);
  const update = useSettingsStore((s) => s.update);
  const stats = useStatsStore((s) => s.stats);
  const resetStats = useStatsStore((s) => s.reset);

  const [tab, setTab] = useState<'play' | 'data'>('play');
  const [confirmReset, setConfirmReset] = useState(false);

  const handleReset = () => {
    if (!confirmReset) {
      setConfirmReset(true);
      return;
    }
    setConfirmReset(false);
    resetStats();
  };

  return (
    <Modal title="Settings" onClose={onClose}>
      <div className="flex flex-col gap-4">
        <div
          role="tablist"
          aria-label="Settings tabs"
          className="grid grid-cols-2 gap-2 rounded-lg bg-cocoa/10 p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'play'}
            onClick={() => {
              setTab('play');
              setConfirmReset(false);
            }}
            className={`min-h-11 min-w-11 rounded-md px-3 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus ${
              tab === 'play'
                ? 'bg-cocoa text-cream shadow-xs'
                : 'text-cocoa hover:bg-cocoa/10'
            }`}
          >
            Play
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'data'}
            onClick={() => setTab('data')}
            className={`min-h-11 min-w-11 rounded-md px-3 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus ${
              tab === 'data'
                ? 'bg-cocoa text-cream shadow-xs'
                : 'text-cocoa hover:bg-cocoa/10'
            }`}
          >
            Data
          </button>
        </div>

        {tab === 'play' ? (
          <div
            role="tabpanel"
            aria-label="Play"
            className="flex flex-col gap-4"
          >
            <div className="flex flex-col gap-2">
              <span className="text-sm font-semibold text-cocoa">
                Cookie placement gesture
              </span>
              <div
                role="radiogroup"
                aria-label="Cookie placement gesture"
                className="grid grid-cols-3 gap-1 rounded-lg bg-cocoa/10 p-1"
              >
                {PLACEMENT_OPTIONS.map((option) => {
                  const selected = settings.placementMode === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => update({ placementMode: option.value })}
                      className={`min-h-11 min-w-11 rounded-md px-2 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus ${
                        selected
                          ? 'bg-cocoa text-cream shadow-xs'
                          : 'text-cocoa hover:bg-cocoa/10'
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col gap-2">
              {TOGGLE_ITEMS.map((item) => {
                const enabled = settings[item.key];
                return (
                  <button
                    key={item.key}
                    type="button"
                    role="switch"
                    aria-checked={enabled}
                    onClick={() => update({ [item.key]: !enabled })}
                    className="flex min-h-11 min-w-11 items-center justify-between rounded-xl border border-cocoa/20 px-3 py-2 text-left text-sm font-medium text-cocoa transition-colors hover:bg-cocoa/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                  >
                    <span>{item.label}</span>
                    <span
                      aria-hidden="true"
                      className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                        enabled
                          ? 'bg-cocoa text-cream'
                          : 'bg-cocoa/15 text-cocoa'
                      }`}
                    >
                      {enabled ? 'On' : 'Off'}
                    </span>
                  </button>
                );
              })}
            </div>
            {onReplayTutorial !== undefined && (
              <button
                type="button"
                onClick={onReplayTutorial}
                className="min-h-11 min-w-11 rounded-xl border border-cocoa/25 px-4 text-sm font-semibold text-cocoa transition-colors hover:bg-cocoa/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
              >
                Replay tutorial
              </button>
            )}
          </div>
        ) : (
          <div
            role="tabpanel"
            aria-label="Data"
            className="flex flex-col gap-4"
          >
            <div className="flex flex-col gap-2">
              {TIER_IDS.map((tier) => {
                const entry = stats.tiers[tier];
                return (
                  <div
                    key={tier}
                    className="flex items-center justify-between rounded-xl border border-cocoa/15 px-3 py-2 text-sm"
                  >
                    <span className="font-semibold">{TIER_LABELS[tier]}</span>
                    <div className="flex items-center gap-3 text-xs tabular-nums">
                      <span>Solved: {entry.solved}</span>
                      <span>
                        Best:{' '}
                        {entry.bestMs !== null ? formatTime(entry.bestMs) : '—'}
                      </span>
                      <span>Streak: {entry.streak}</span>
                    </div>
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleReset}
              className="min-h-11 min-w-11 rounded-xl border border-rose-700/40 bg-rose-50 px-4 text-sm font-semibold text-rose-800 transition-colors hover:bg-rose-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
            >
              {confirmReset ? 'Confirm reset stats' : 'Reset stats'}
            </button>
          </div>
        )}

        <div className="flex justify-end pt-1">
          <button
            type="button"
            onClick={onClose}
            className="min-h-11 min-w-11 rounded-xl border border-cocoa/25 px-4 text-sm font-semibold text-cocoa transition-colors hover:bg-cocoa/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            Close
          </button>
        </div>
      </div>
    </Modal>
  );
}
