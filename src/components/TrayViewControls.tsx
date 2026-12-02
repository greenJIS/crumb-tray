import { useLayoutEffect, useRef } from 'react';
import {
  MOVE_MODE_LABEL,
  TRAY_VIEW_LABEL,
  ZOOM_FIT_LABEL,
  ZOOM_IN_LABEL,
  ZOOM_OUT_LABEL,
} from '../lib/text.ts';

export interface TrayViewControlsProps {
  readonly zoom: number;
  readonly maxZoom: number;
  readonly moveMode: boolean;
  readonly onZoomIn: () => void;
  readonly onZoomOut: () => void;
  readonly onFit: () => void;
  readonly onToggleMove: () => void;
}

const BUTTON_BASE =
  'min-h-11 min-w-11 rounded-lg border border-cocoa/25 px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:cursor-not-allowed disabled:opacity-50';
const BUTTON_DEFAULT = `${BUTTON_BASE} text-cocoa hover:bg-cocoa/10`;
const BUTTON_PRESSED = `${BUTTON_BASE} bg-cocoa text-cream shadow-xs`;

export function TrayViewControls({
  zoom,
  maxZoom,
  moveMode,
  onZoomIn,
  onZoomOut,
  onFit,
  onToggleMove,
}: TrayViewControlsProps) {
  const zoomOutRef = useRef<HTMLButtonElement | null>(null);
  const zoomInRef = useRef<HTMLButtonElement | null>(null);
  const pendingFocusRef = useRef<'in' | 'out' | null>(null);

  const atMin = zoom <= 1;
  const atMax = zoom >= maxZoom;

  useLayoutEffect(() => {
    const target = pendingFocusRef.current;
    pendingFocusRef.current = null;
    if (target === 'out' && atMax) {
      zoomOutRef.current?.focus();
    } else if (target === 'in' && atMin) {
      zoomInRef.current?.focus();
    }
  }, [zoom, atMin, atMax]);

  const handleZoomOut = () => {
    pendingFocusRef.current = 'in';
    onZoomOut();
  };

  const handleZoomIn = () => {
    pendingFocusRef.current = 'out';
    onZoomIn();
  };

  return (
    <div
      role="group"
      aria-label={TRAY_VIEW_LABEL}
      className="flex flex-wrap items-center justify-between gap-2"
    >
      <div className="flex flex-wrap items-center gap-2">
        <button
          ref={zoomOutRef}
          type="button"
          disabled={atMin}
          onClick={handleZoomOut}
          className={BUTTON_DEFAULT}
        >
          {ZOOM_OUT_LABEL}
        </button>
        <button
          ref={zoomInRef}
          type="button"
          disabled={atMax}
          onClick={handleZoomIn}
          className={BUTTON_DEFAULT}
        >
          {ZOOM_IN_LABEL}
        </button>
        <button type="button" onClick={onFit} className={BUTTON_DEFAULT}>
          {ZOOM_FIT_LABEL}
        </button>
        <button
          type="button"
          aria-pressed={moveMode}
          onClick={onToggleMove}
          className={moveMode ? BUTTON_PRESSED : BUTTON_DEFAULT}
        >
          {MOVE_MODE_LABEL}
        </button>
      </div>
      <output
        aria-live="polite"
        className="text-xs font-semibold text-cocoa tabular-nums"
      >
        {`${Math.round(zoom * 100)}%`}
      </output>
    </div>
  );
}
