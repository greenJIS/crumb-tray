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
      className="inline-flex rounded-lg bg-cocoa/10 p-1"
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
            className={`min-h-11 min-w-11 rounded-md px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus ${
              active
                ? 'bg-cocoa text-cream shadow-xs'
                : 'text-cocoa hover:bg-cocoa/10'
            }`}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
