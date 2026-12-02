import type { KeyboardEvent, PointerEvent } from 'react';
import type { CellState } from '../game/types.ts';
import { REGION_BG, REGION_PATTERN } from './regionStyles.ts';

export interface CellEdges {
  readonly top: boolean;
  readonly right: boolean;
  readonly bottom: boolean;
  readonly left: boolean;
}

export interface CellProps {
  readonly cell: number;
  readonly state: CellState;
  readonly region: number;
  readonly edges: CellEdges;
  readonly label: string;
  readonly isHint: boolean;
  readonly isConflict: boolean;
  readonly isDrag: boolean;
  readonly visuals?: 'full' | 'overlay';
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
  edges,
  label,
  isHint,
  isConflict,
  isDrag,
  visuals = 'full',
  patterned = false,
  tabIndex,
  buttonRef,
  onFocus,
  onKeyDown,
  onPointerDown,
  onPointerEnter,
}: CellProps) {
  const isOverlay = visuals === 'overlay';
  const bgClass = isOverlay ? '' : (REGION_BG[region] ?? 'bg-cream');
  const patternClass =
    patterned && (state === 'empty' || state === 'crumb')
      ? (REGION_PATTERN[region] ?? '')
      : '';
  const borderTop = edges.top
    ? 'border-t-2 border-t-cocoa'
    : 'border-t border-t-cocoa/25';
  const borderRight = edges.right
    ? 'border-r-2 border-r-cocoa'
    : 'border-r border-r-cocoa/25';
  const borderBottom = edges.bottom
    ? 'border-b-2 border-b-cocoa'
    : 'border-b border-b-cocoa/25';
  const borderLeft = edges.left
    ? 'border-l-2 border-l-cocoa'
    : 'border-l border-l-cocoa/25';
  const ringClass = isConflict
    ? 'ring-3 ring-inset ring-conflict'
    : isHint
      ? 'ring-4 ring-inset ring-cocoa'
      : '';
  const dragClass = isDrag ? (isOverlay ? 'bg-cocoa/15' : 'brightness-90') : '';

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
      data-drag={isDrag ? 'true' : undefined}
      onFocus={onFocus}
      onKeyDown={onKeyDown}
      onPointerDown={onPointerDown}
      onPointerEnter={onPointerEnter}
      className={`relative flex aspect-square items-center justify-center select-none focus-visible:z-10 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus ${bgClass} ${patternClass} ${borderTop} ${borderRight} ${borderBottom} ${borderLeft} ${ringClass} ${dragClass}`}
    >
      {!isOverlay && state === 'crumb' && (
        <span
          aria-hidden="true"
          className="pointer-events-none size-2 rounded-full bg-cocoa"
        />
      )}
      {!isOverlay && state === 'cookie' && (
        <span
          aria-hidden="true"
          className="pointer-events-none size-3/4 rounded-full bg-crust ring-2 ring-cocoa"
        />
      )}
      {!isOverlay && state === 'locked' && (
        <span
          aria-hidden="true"
          className="pointer-events-none relative flex size-4 items-center justify-center"
        >
          <span className="absolute h-0.5 w-3.5 rotate-45 rounded-full bg-cocoa" />
          <span className="absolute h-0.5 w-3.5 -rotate-45 rounded-full bg-cocoa" />
        </span>
      )}
    </button>
  );
}
