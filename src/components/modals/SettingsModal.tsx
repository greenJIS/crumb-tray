import {
  createContext,
  type Dispatch,
  type FocusEvent,
  type ReactNode,
  type SetStateAction,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react';
import { TIER_IDS } from '../../engine/index.ts';
import type { PlacementMode, ThemeMode } from '../../game/settings.ts';
import { formatTime, TIER_LABELS } from '../../lib/tierLabels.ts';
import { useSettingsStore } from '../../store/settingsStore.ts';
import { useStatsStore } from '../../store/statsStore.ts';
import { Modal } from '../Modal.tsx';

export interface SettingsModalProps {
  readonly open?: boolean;
  readonly onClose: () => void;
  readonly onReplayTutorial?: () => void;
}

type SettingsTab = 'play' | 'look' | 'sound' | 'data';

const SETTINGS_TABS: readonly { key: SettingsTab; label: string }[] = [
  { key: 'play', label: 'Play' },
  { key: 'look', label: 'Look' },
  { key: 'sound', label: 'Sound' },
  { key: 'data', label: 'Data' },
];

const PLACEMENT_OPTIONS: readonly { value: PlacementMode; label: string }[] = [
  { value: 'both', label: 'Both' },
  { value: 'double', label: 'Double tap' },
  { value: 'long', label: 'Long press' },
];

const THEME_OPTIONS: readonly { value: ThemeMode; label: string }[] = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

const DESCRIPTIONS = {
  placementMode:
    'Pick how to place the opposite mark: double-tap, hold, or both.',
  autoCrumbs: 'Auto-fills crumbs around each correct cookie you place.',
  autoCrumbsRegion:
    "Also auto-fills crumbs across the cookie's whole color region.",
  showConflicts: 'Highlights wrong cookies and conflicting cells in red.',
  showTimer: 'Shows or hides the puzzle timer.',
  colourblindPatterns:
    'Adds textures to tiles so regions stay clear without color.',
  theme: 'Switches between Light and Dark color themes.',
  sound: 'Turns move, hint, and win/fail sound effects on or off.',
  volume: 'Sets sound effect volume from 0% to 100%.',
  vibration: 'Triggers haptic vibration on supported mobile devices.',
} as const;

interface ToggleItem {
  readonly key:
    | 'autoCrumbs'
    | 'autoCrumbsRegion'
    | 'showConflicts'
    | 'showTimer'
    | 'colourblindPatterns';
  readonly label: string;
  readonly place?: 'above' | 'below';
}

const TOGGLE_ITEMS: readonly ToggleItem[] = [
  { key: 'autoCrumbs', label: 'Auto-crumbs', place: 'below' },
  { key: 'autoCrumbsRegion', label: 'Auto-crumbs region', place: 'below' },
  { key: 'showConflicts', label: 'Show conflicts', place: 'above' },
  { key: 'showTimer', label: 'Show timer', place: 'above' },
  { key: 'colourblindPatterns', label: 'Colourblind patterns', place: 'above' },
];

interface TooltipContextValue {
  readonly activeId: string | null;
  readonly setActiveId: Dispatch<SetStateAction<string | null>>;
}

const TooltipContext = createContext<TooltipContextValue | null>(null);

function SettingRegion({
  description,
  place = 'below',
  className = '',
  children,
}: {
  readonly description: string;
  readonly place?: 'above' | 'below';
  readonly className?: string;
  readonly children: (descId: string | undefined) => ReactNode;
}) {
  const descId = useId();
  const ctx = useContext(TooltipContext);
  const [localOpen, setLocalOpen] = useState(false);
  const pointerDownRef = useRef(false);
  const pointerTimerRef = useRef<number | null>(null);

  const open = ctx !== null ? ctx.activeId === descId : localOpen;

  useEffect(
    () => () => {
      if (pointerTimerRef.current !== null) {
        window.clearTimeout(pointerTimerRef.current);
      }
    },
    [],
  );

  const showTip = () => {
    if (ctx !== null) {
      ctx.setActiveId(descId);
    } else {
      setLocalOpen(true);
    }
  };

  const hideTip = () => {
    if (ctx !== null) {
      ctx.setActiveId((cur) => (cur === descId ? null : cur));
    } else {
      setLocalOpen(false);
    }
  };

  const handlePointerInteraction = () => {
    pointerDownRef.current = true;
    if (pointerTimerRef.current !== null) {
      window.clearTimeout(pointerTimerRef.current);
    }
    pointerTimerRef.current = window.setTimeout(() => {
      pointerTimerRef.current = null;
      pointerDownRef.current = false;
    }, 0);
  };

  const handleFocus = () => {
    if (pointerDownRef.current) return;
    showTip();
  };

  const handleBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (event.currentTarget.contains(event.relatedTarget)) return;
    pointerDownRef.current = false;
    hideTip();
  };

  return (
    <div
      onMouseEnter={showTip}
      onMouseLeave={hideTip}
      onPointerDown={handlePointerInteraction}
      onMouseDown={handlePointerInteraction}
      onFocus={handleFocus}
      onBlur={handleBlur}
      className={`relative ${className}`}
    >
      {children(open ? descId : undefined)}
      <div
        id={descId}
        role="tooltip"
        aria-hidden={!open}
        data-open={open}
        data-place={place}
        className={`pointer-events-none absolute inset-x-0 z-20 tooltip-pop rounded-xl border border-ink/20 bg-ink px-3 py-1.5 text-xs/relaxed font-medium text-surface shadow-lg ${
          place === 'above' ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
        } ${open ? 'visible opacity-100' : 'invisible opacity-0'}`}
      >
        {description}
      </div>
    </div>
  );
}

function SwitchRow({
  label,
  description,
  place,
  checked,
  onToggle,
}: {
  readonly label: string;
  readonly description: string;
  readonly place?: 'above' | 'below';
  readonly checked: boolean;
  readonly onToggle: () => void;
}) {
  return (
    <SettingRegion
      description={description}
      place={place}
      className="rounded-xl border border-ink/20 px-3 py-1 transition-colors hover:bg-ink/5"
    >
      {(descId) => (
        <button
          type="button"
          role="switch"
          aria-checked={checked}
          aria-describedby={descId}
          onClick={onToggle}
          className="flex min-h-11 w-full min-w-11 items-center justify-between rounded-lg text-left text-sm font-medium text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-focus"
        >
          <span>{label}</span>
          <span
            aria-hidden="true"
            className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
              checked ? 'bg-ink text-surface' : 'bg-ink/15 text-ink'
            }`}
          >
            {checked ? 'On' : 'Off'}
          </span>
        </button>
      )}
    </SettingRegion>
  );
}

export function SettingsModal({
  open = true,
  onClose,
  onReplayTutorial,
}: SettingsModalProps) {
  const settings = useSettingsStore((s) => s.settings);
  const update = useSettingsStore((s) => s.update);
  const resetSettings = useSettingsStore((s) => s.reset);
  const stats = useStatsStore((s) => s.stats);
  const resetStats = useStatsStore((s) => s.reset);
  const volumeId = useId();

  const [tab, setTab] = useState<SettingsTab>('play');
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmFactoryReset, setConfirmFactoryReset] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);

  const handleReset = () => {
    if (!confirmReset) {
      setConfirmReset(true);
      return;
    }
    setConfirmReset(false);
    resetStats();
  };

  const handleFactoryReset = () => {
    if (!confirmFactoryReset) {
      setConfirmFactoryReset(true);
      return;
    }
    setConfirmFactoryReset(false);
    resetSettings();
  };

  return (
    <Modal title="Settings" open={open} onClose={onClose}>
      <TooltipContext.Provider value={{ activeId, setActiveId }}>
        <div className="flex flex-col gap-4">
          <div
            role="tablist"
            aria-label="Settings tabs"
            className="grid grid-cols-4 gap-2 rounded-lg bg-ink/10 p-1"
          >
            {SETTINGS_TABS.map((entry) => (
              <button
                key={entry.key}
                type="button"
                role="tab"
                aria-selected={tab === entry.key}
                onClick={() => {
                  setTab(entry.key);
                  setActiveId(null);
                  setConfirmFactoryReset(false);
                  if (entry.key !== 'data') setConfirmReset(false);
                }}
                className={`min-h-11 min-w-11 rounded-md px-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-focus ${
                  tab === entry.key
                    ? 'bg-ink text-surface shadow-xs'
                    : 'text-ink hover:bg-ink/10'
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
              <SettingRegion
                description={DESCRIPTIONS.placementMode}
                place="below"
                className="flex flex-col gap-2"
              >
                {(descId) => (
                  <>
                    <span className="text-sm font-semibold text-ink">
                      Cookie placement gesture
                    </span>
                    <div
                      role="radiogroup"
                      aria-label="Cookie placement gesture"
                      aria-describedby={descId}
                      className="grid grid-cols-3 gap-1 rounded-lg bg-ink/10 p-1"
                    >
                      {PLACEMENT_OPTIONS.map((option) => {
                        const selected =
                          settings.placementMode === option.value;
                        return (
                          <button
                            key={option.value}
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            onClick={() =>
                              update({ placementMode: option.value })
                            }
                            className={`min-h-11 min-w-11 rounded-md px-2 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-focus ${
                              selected
                                ? 'bg-ink text-surface shadow-xs'
                                : 'text-ink hover:bg-ink/10'
                            }`}
                          >
                            {option.label}
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}
              </SettingRegion>

              <div className="flex flex-col gap-2">
                {TOGGLE_ITEMS.map((item) => (
                  <SwitchRow
                    key={item.key}
                    label={item.label}
                    description={DESCRIPTIONS[item.key]}
                    place={item.place}
                    checked={settings[item.key]}
                    onToggle={() => update({ [item.key]: !settings[item.key] })}
                  />
                ))}
              </div>
              {onReplayTutorial !== undefined && (
                <button
                  type="button"
                  onClick={onReplayTutorial}
                  className="min-h-11 min-w-11 rounded-xl border border-ink/25 px-4 text-sm font-semibold text-ink transition-colors hover:bg-ink/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-focus"
                >
                  Replay tutorial
                </button>
              )}
            </div>
          ) : tab === 'look' ? (
            <div
              role="tabpanel"
              aria-label="Look"
              className="flex flex-col gap-4"
            >
              <SettingRegion
                description={DESCRIPTIONS.theme}
                place="below"
                className="flex flex-col gap-2"
              >
                {(descId) => (
                  <>
                    <span className="text-sm font-semibold text-ink">
                      Theme
                    </span>
                    <div
                      role="radiogroup"
                      aria-label="Theme"
                      aria-describedby={descId}
                      className="grid grid-cols-2 gap-1 rounded-lg bg-ink/10 p-1"
                    >
                      {THEME_OPTIONS.map((option) => {
                        const selected = settings.theme === option.value;
                        return (
                          <button
                            key={option.value}
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            onClick={() => update({ theme: option.value })}
                            className={`min-h-11 min-w-11 rounded-md px-2 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-focus ${
                              selected
                                ? 'bg-ink text-surface shadow-xs'
                                : 'text-ink hover:bg-ink/10'
                            }`}
                          >
                            {option.label}
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}
              </SettingRegion>
            </div>
          ) : tab === 'sound' ? (
            <div
              role="tabpanel"
              aria-label="Sound"
              className="flex flex-col gap-3"
            >
              <SwitchRow
                label="Sound"
                description={DESCRIPTIONS.sound}
                place="below"
                checked={settings.sound}
                onToggle={() => update({ sound: !settings.sound })}
              />
              <SettingRegion
                description={DESCRIPTIONS.volume}
                place="above"
                className="flex min-h-11 flex-col gap-2 rounded-xl border border-ink/20 px-3 py-2.5 transition-colors hover:bg-ink/5"
              >
                {(descId) => (
                  <>
                    <div className="flex items-center justify-between text-sm font-medium text-ink">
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
                      aria-describedby={descId}
                      onChange={(e) =>
                        update({ volume: Number(e.target.value) })
                      }
                      className="min-h-11 w-full cursor-pointer accent-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-focus"
                    />
                  </>
                )}
              </SettingRegion>
              <SwitchRow
                label="Vibration"
                description={DESCRIPTIONS.vibration}
                place="above"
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
                      className="flex items-center justify-between rounded-xl border border-ink/15 px-3 py-2 text-sm"
                    >
                      <span className="font-semibold">{TIER_LABELS[tier]}</span>
                      <div className="flex items-center gap-3 text-xs tabular-nums">
                        <span>Solved: {entry.solved}</span>
                        <span>
                          Best:{' '}
                          {entry.bestMs !== null
                            ? formatTime(entry.bestMs)
                            : '—'}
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
                className="min-h-11 min-w-11 rounded-xl border border-danger-border bg-danger-bg px-4 text-sm font-semibold text-danger-text transition-colors hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-focus"
              >
                {confirmReset ? 'Confirm reset stats' : 'Reset stats'}
              </button>
            </div>
          )}

          <div className="flex items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={handleFactoryReset}
              className={`min-h-11 min-w-11 rounded-xl border px-4 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-focus ${
                confirmFactoryReset
                  ? 'border-danger-border bg-danger-bg text-danger-text hover:opacity-90'
                  : 'border-ink/25 text-ink hover:bg-ink/10'
              }`}
            >
              {confirmFactoryReset ? 'Confirm factory reset' : 'Factory reset'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-h-11 min-w-11 rounded-xl border border-ink/25 px-4 text-sm font-semibold text-ink transition-colors hover:bg-ink/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-focus"
            >
              Close
            </button>
          </div>
        </div>
      </TooltipContext.Provider>
    </Modal>
  );
}
