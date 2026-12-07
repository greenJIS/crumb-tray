import type { ActionMode } from '../store/gameStore.ts';

export interface ActionToggleProps {
  readonly mode: ActionMode;
  readonly onChange: (mode: ActionMode) => void;
}

const MODES: readonly { value: ActionMode; label: string }[] = [
  { value: 'crumb', label: 'Crumb' },
  { value: 'cookie', label: 'Cookie' },
];

export function ActionToggle({ mode, onChange }: ActionToggleProps) {
  return (
    <div
      role="radiogroup"
      aria-label="Action mode"
      className="grid flex-1 grid-cols-2 rounded-[15px] border border-tray-card-border bg-tray-card p-[3px]"
    >
      {MODES.map((item) => {
        const active = mode === item.value;
        return (
          <button
            key={item.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(item.value)}
            className={`min-h-11 min-w-11 rounded-[11px] px-3 text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-focus ${
              active
                ? 'bg-accent text-ink-deep shadow-[0_2px_0_var(--color-tray-pill-shadow)]'
                : 'text-ink hover:bg-ink/10'
            }`}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
