import type { KeyboardEvent, PointerEvent } from 'react';
import type { CellState } from '../game/types.ts';
import { REGION_BG, REGION_PATTERN } from './regionStyles.ts';

export interface CellProps {
  readonly cell: number;
  readonly state: CellState;
  readonly region: number;
  readonly label: string;
  readonly dense?: boolean;
  readonly isHint: boolean;
  readonly isConflict: boolean;
  readonly patterned?: boolean;
  readonly tabIndex: 0 | -1;
  readonly buttonRef: (el: HTMLButtonElement | null) => void;
  readonly onFocus: () => void;
  readonly onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => void;
  readonly onPointerDown?: (event: PointerEvent<HTMLButtonElement>) => void;
  readonly onPointerEnter?: (event: PointerEvent<HTMLButtonElement>) => void;
}

export function Cell({
  cell,
  state,
  region,
  label,
  dense = false,
  isHint,
  isConflict,
  patterned = false,
  tabIndex,
  buttonRef,
  onFocus,
  onKeyDown,
  onPointerDown,
  onPointerEnter,
}: CellProps) {
  const bgClass = REGION_BG[region] ?? 'bg-cream';
  const patternClass =
    patterned && (state === 'empty' || state === 'crumb')
      ? (REGION_PATTERN[region] ?? '')
      : '';
  const radiusClass = dense ? 'rounded-[3px]' : 'rounded-[5px]';
  const ringClass = isConflict
    ? 'z-10 ring-3 ring-inset ring-conflict'
    : isHint
      ? 'z-10 ring-3 ring-inset ring-focus motion-safe:animate-[hint-pulse_1.4s_ease-in-out_infinite] motion-reduce:animate-none'
      : '';

  return (
    <button
      ref={buttonRef}
      type="button"
      role="gridcell"
      aria-label={label}
      tabIndex={tabIndex}
      data-cell={cell}
      data-state={state}
      data-region={region}
      data-hint={isHint ? 'true' : undefined}
      data-conflict={isConflict ? 'true' : undefined}
      onFocus={onFocus}
      onKeyDown={onKeyDown}
      onPointerDown={onPointerDown}
      onPointerEnter={onPointerEnter}
      className={`relative flex aspect-square items-center justify-center shadow-[inset_0_1px_0_rgba(255,255,255,0.3),inset_0_-2px_0_rgba(61,36,16,0.15)] transition-transform duration-100 select-none focus-visible:z-20 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus active:scale-92 motion-reduce:transition-none motion-reduce:active:scale-100 ${radiusClass} ${bgClass} ${patternClass} ${ringClass}`}
    >
      {state === 'crumb' && (
        <span
          aria-hidden="true"
          className="pointer-events-none size-[26%] rounded-full bg-cocoa/80"
        />
      )}
      {state === 'cookie' && (
        <svg
          aria-hidden="true"
          viewBox="0 0 40 40"
          className="pointer-events-none size-[78%] drop-shadow-[0_2px_1px_rgba(61,36,16,0.25)] motion-safe:animate-[cookie-pop_180ms_cubic-bezier(0.34,1.56,0.64,1)] motion-reduce:animate-none"
        >
          <circle cx="20" cy="21" r="15.5" fill="#b7742f" />
          <circle
            cx="20"
            cy="19"
            r="15.5"
            fill="#e2a357"
            stroke="#5a3a1a"
            strokeWidth="2"
          />
          <path
            d="M10 13 Q14 9 20 9"
            fill="none"
            stroke="#f8d29a"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <circle cx="14" cy="15" r="2.2" fill="#4b2e16" />
          <circle cx="25" cy="14" r="1.9" fill="#4b2e16" />
          <circle cx="26" cy="24" r="2.2" fill="#4b2e16" />
          <circle cx="15" cy="24" r="1.9" fill="#4b2e16" />
          <circle cx="20.5" cy="19.5" r="1.6" fill="#4b2e16" />
        </svg>
      )}
      {state === 'locked' && (
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="pointer-events-none size-[48%]"
        >
          <path
            d="M6 6 L18 18 M18 6 L6 18"
            stroke="var(--color-conflict)"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </svg>
      )}
    </button>
  );
}
