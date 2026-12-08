import type { Hint } from '../game/hints.ts';
import { hintText, NO_HINTS_LEFT_TEXT } from '../lib/text.ts';

export interface HintBarProps {
  readonly hint: Hint | null;
  readonly hintsLeft: number;
  readonly size?: number;
  readonly emptyMessage?: string;
  readonly open?: boolean;
  readonly showCaret?: boolean;
  readonly onApply: () => void;
  readonly onClose: () => void;
}

export function HintBar({
  hint,
  hintsLeft,
  size,
  emptyMessage = NO_HINTS_LEFT_TEXT,
  open = true,
  showCaret = false,
  onApply,
  onClose,
}: HintBarProps) {
  const canApply = hint !== null && hintsLeft > 0 && hint.kind !== 'region';
  const body = hint !== null ? hintText(hint, size) : emptyMessage;

  return (
    <div
      role="region"
      aria-label="Hint"
      aria-hidden={!open}
      data-open={open}
      className={`relative flex hint-bubble flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-ink/20 bg-surface px-3.5 py-2.5 text-sm text-ink shadow-xl ${
        open ? 'pointer-events-auto' : 'pointer-events-none'
      }`}
    >
      <p className="min-w-0 flex-1 font-medium">{body}</p>
      <div className="flex shrink-0 items-center gap-2">
        {hint !== null && (
          <button
            type="button"
            disabled={!canApply}
            onClick={onApply}
            className="min-h-11 min-w-11 rounded-xl bg-accent px-3 text-sm font-bold text-ink-deep transition-colors hover:bg-accent/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-focus disabled:cursor-not-allowed disabled:opacity-50"
          >
            Apply
          </button>
        )}
        <button
          type="button"
          onClick={onClose}
          className="min-h-11 min-w-11 rounded-xl border border-ink/25 px-3 text-sm font-semibold text-ink transition-colors hover:bg-ink/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-focus"
        >
          Close
        </button>
      </div>
      {showCaret && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute right-8 -bottom-1.5 size-3 rotate-45 border-r-2 border-b-2 border-ink/20 bg-surface"
        />
      )}
    </div>
  );
}
