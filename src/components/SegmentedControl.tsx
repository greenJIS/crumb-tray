import type { CSSProperties } from 'react';

export interface SegmentedOption<T extends string> {
  readonly value: T;
  readonly label: string;
}

export interface SegmentedControlProps<T extends string> {
  readonly kind?: 'radiogroup' | 'tablist';
  readonly ariaLabel: string;
  readonly ariaDescribedBy?: string;
  readonly options: readonly SegmentedOption<T>[];
  readonly value: T;
  readonly onChange: (value: T) => void;
  readonly variant?: 'ink' | 'tray';
  readonly textSizeClass?: string;
  readonly className?: string;
}

const GRID_COLS: Readonly<Record<number, string>> = {
  2: 'grid-cols-2',
  3: 'grid-cols-3',
  4: 'grid-cols-4',
};

const THUMB_WIDTH: Readonly<Record<number, string>> = {
  2: 'w-1/2',
  3: 'w-1/3',
  4: 'w-1/4',
};

const VARIANT_CLASSES = {
  ink: {
    track: 'rounded-lg bg-ink/10 p-1',
    thumb: 'rounded-md bg-ink shadow-xs',
    button: 'rounded-md px-2 font-semibold',
    activeText: 'text-surface',
  },
  tray: {
    track: 'rounded-[15px] border border-tray-card-border bg-tray-card p-[3px]',
    thumb:
      'rounded-[11px] bg-accent shadow-[0_2px_0_var(--color-tray-pill-shadow)]',
    button: 'rounded-[11px] px-3 font-bold',
    activeText: 'text-ink-deep',
  },
} as const;

/**
 * Equal-width segmented pill control with a CSS transform sliding active thumb.
 */
export function SegmentedControl<T extends string>({
  kind = 'radiogroup',
  ariaLabel,
  ariaDescribedBy,
  options,
  value,
  onChange,
  variant = 'ink',
  textSizeClass = 'text-xs',
  className = '',
}: SegmentedControlProps<T>) {
  const activeIndex = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  );
  const styles = VARIANT_CLASSES[variant];
  const isTab = kind === 'tablist';
  const gridColsClass = GRID_COLS[options.length] ?? 'grid-cols-2';
  const thumbWidthClass = THUMB_WIDTH[options.length] ?? 'w-1/2';

  return (
    <div
      role={kind}
      aria-label={ariaLabel}
      aria-describedby={ariaDescribedBy}
      className={`${styles.track} ${className}`.trim()}
    >
      <div className={`relative grid ${gridColsClass}`}>
        <span
          aria-hidden="true"
          data-pill-thumb="true"
          style={{ '--pill-index': String(activeIndex) } as CSSProperties}
          className={`pointer-events-none absolute inset-y-0 left-0 pill-thumb ${thumbWidthClass} ${styles.thumb}`}
        />
        {options.map((option) => {
          const active = option.value === value;
          const ariaState = isTab
            ? { 'aria-selected': active }
            : { 'aria-checked': active };
          return (
            <button
              key={option.value}
              type="button"
              role={isTab ? 'tab' : 'radio'}
              {...ariaState}
              onClick={() => onChange(option.value)}
              className={`relative z-10 min-h-11 min-w-11 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-focus motion-reduce:transition-none ${styles.button} ${textSizeClass} ${
                active ? styles.activeText : 'text-ink hover:bg-ink/10'
              }`}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
