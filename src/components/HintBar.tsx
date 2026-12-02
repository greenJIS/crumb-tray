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
      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-cocoa/20 bg-cream px-3 py-2 text-sm text-cocoa shadow-xs"
    >
      <p className="min-w-0 flex-1">{hintText(hint, size)}</p>
      <div className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          disabled={!canApply}
          onClick={onApply}
          className="min-h-11 min-w-11 rounded-lg bg-crust px-3 text-sm font-semibold text-cocoa-deep transition-colors hover:bg-crust/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:cursor-not-allowed disabled:opacity-50"
        >
          Apply
        </button>
        <button
          type="button"
          onClick={onClose}
          className="min-h-11 min-w-11 rounded-lg border border-cocoa/25 px-3 text-sm font-medium text-cocoa transition-colors hover:bg-cocoa/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          Close
        </button>
      </div>
    </div>
  );
}
