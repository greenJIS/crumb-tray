import { useId, useState } from 'react';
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

type SettingsTab = 'play' | 'sound' | 'data';

const SETTINGS_TABS: readonly { key: SettingsTab; label: string }[] = [
  { key: 'play', label: 'Play' },
  { key: 'sound', label: 'Sound' },
  { key: 'data', label: 'Data' },
];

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

function SwitchRow({
  label,
  checked,
  onToggle,
}: {
  readonly label: string;
  readonly checked: boolean;
  readonly onToggle: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={onToggle}
      className="flex min-h-11 min-w-11 items-center justify-between rounded-xl border border-cocoa/20 px-3 py-2 text-left text-sm font-medium text-cocoa transition-colors hover:bg-cocoa/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
    >
      <span>{label}</span>
      <span
        aria-hidden="true"
        className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
          checked ? 'bg-cocoa text-cream' : 'bg-cocoa/15 text-cocoa'
        }`}
      >
        {checked ? 'On' : 'Off'}
      </span>
    </button>
  );
}

export function SettingsModal({
  onClose,
  onReplayTutorial,
}: SettingsModalProps) {
  const settings = useSettingsStore((s) => s.settings);
  const update = useSettingsStore((s) => s.update);
  const stats = useStatsStore((s) => s.stats);
  const resetStats = useStatsStore((s) => s.reset);
  const volumeId = useId();

  const [tab, setTab] = useState<SettingsTab>('play');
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
          className="grid grid-cols-3 gap-2 rounded-lg bg-cocoa/10 p-1"
        >
          {SETTINGS_TABS.map((entry) => (
            <button
              key={entry.key}
              type="button"
              role="tab"
              aria-selected={tab === entry.key}
              onClick={() => {
                setTab(entry.key);
                if (entry.key !== 'data') setConfirmReset(false);
              }}
              className={`min-h-11 min-w-11 rounded-md px-3 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus ${
                tab === entry.key
                  ? 'bg-cocoa text-cream shadow-xs'
                  : 'text-cocoa hover:bg-cocoa/10'
              }`}
            >
              {entry.label}
            </button>
          ))}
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
              {TOGGLE_ITEMS.map((item) => (
                <SwitchRow
                  key={item.key}
                  label={item.label}
                  checked={settings[item.key]}
                  onToggle={() => update({ [item.key]: !settings[item.key] })}
                />
              ))}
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
        ) : tab === 'sound' ? (
          <div
            role="tabpanel"
            aria-label="Sound"
            className="flex flex-col gap-3"
          >
            <SwitchRow
              label="Sound"
              checked={settings.sound}
              onToggle={() => update({ sound: !settings.sound })}
            />
            <div className="flex min-h-11 flex-col gap-2 rounded-xl border border-cocoa/20 px-3 py-2.5">
              <div className="flex items-center justify-between text-sm font-medium text-cocoa">
                <label htmlFor={volumeId}>Volume</label>
                <span className="text-xs font-bold tabular-nums">
                  {settings.volume}%
                </span>
              </div>
              <input
                id={volumeId}
                type="range"
                min={0}
                max={100}
                step={5}
                value={settings.volume}
                aria-valuetext={`${settings.volume}%`}
                onChange={(e) => update({ volume: Number(e.target.value) })}
                className="min-h-11 w-full cursor-pointer accent-cocoa focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
              />
            </div>
            <SwitchRow
              label="Vibration"
              checked={settings.vibration}
              onToggle={() => update({ vibration: !settings.vibration })}
            />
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
