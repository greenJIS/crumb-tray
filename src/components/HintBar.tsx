import type { Hint } from '../game/hints.ts';
import { hintText } from '../lib/text.ts';

export interface HintBarProps {
  readonly hint: Hint;
  readonly hintsLeft: number;
  readonly size?: number;
  readonly onApply: () => void;
  readonly onClose: () => void;
}

export function HintBar({
  hint,
  hintsLeft,
  size,
  onApply,
  onClose,
}: HintBarProps) {
  const canApply = hintsLeft > 0 && hint.kind !== 'region';

  return (
    <div
      role="region"
      aria-label="Hint"
      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-ink/20 bg-surface px-3 py-2 text-sm text-ink shadow-xs"
    >
      <p className="min-w-0 flex-1">{hintText(hint, size)}</p>
      <div className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          disabled={!canApply}
          onClick={onApply}
          className="min-h-11 min-w-11 rounded-lg bg-accent px-3 text-sm font-semibold text-ink-deep transition-colors hover:bg-accent/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-focus disabled:cursor-not-allowed disabled:opacity-50"
        >
          Apply
        </button>
        <button
          type="button"
          onClick={onClose}
          className="min-h-11 min-w-11 rounded-lg border border-ink/25 px-3 text-sm font-medium text-ink transition-colors hover:bg-ink/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-focus"
        >
          Close
        </button>
      </div>
    </div>
  );
}
