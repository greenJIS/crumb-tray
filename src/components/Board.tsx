import {
  type CSSProperties,
  type FocusEvent,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { regionEdges } from '../game/core.ts';
import {
  type Clock,
  createGestureMachine,
  type GestureMachine,
} from '../game/gestures.ts';
import type { PlacementMode } from '../game/settings.ts';
import type { GameState } from '../game/types.ts';
import { cellLabel } from '../lib/text.ts';
import { SQUASH } from '../scene/model/constants.ts';
import { trayLayout } from '../scene/model/trayLayout.ts';
import {
  scrollAfterZoom,
  stepZoom,
  type TrayView,
  ZOOM_MAX,
} from '../scene/model/trayView.ts';
import { Cell } from './Cell.tsx';
import { TrayViewControls } from './TrayViewControls.tsx';

export interface BoardProps {
  readonly game: GameState;
  readonly hintCells: readonly number[];
  readonly conflictCells: readonly number[];
  readonly dragCells: readonly number[];
  readonly onCrumb: (cell: number) => void;
  readonly onCookie: (cell: number) => void;
  readonly placementMode?: PlacementMode;
  readonly visuals?: 'full' | 'overlay';
  readonly patterned?: boolean;
  readonly view?: TrayView;
  readonly onViewChange?: (view: TrayView) => void;
  readonly canvas?: ReactNode;
  readonly onTap?: (cell: number) => void;
  readonly onAlt?: (cell: number) => void;
  readonly onPaint?: (cells: readonly number[], add: boolean) => void;
  readonly onPreview?: (cells: readonly number[]) => void;
  readonly onNotice?: (message: string) => void;
}

const windowClock: Clock = {
  setTimeout: (fn, ms) => window.setTimeout(fn, ms),
  clearTimeout: (id) => window.clearTimeout(id),
};

type TrayStyle = CSSProperties & {
  '--tray-min': string;
  '--tray-max': string;
  '--n': string;
};

type PendingScroll =
  | { readonly type: 'fit' }
  | {
      readonly type: 'zoom';
      readonly left: number;
      readonly top: number;
      readonly vw: number;
      readonly vh: number;
      readonly bw: number;
      readonly bh: number;
    };

export function Board({
  game,
  hintCells,
  conflictCells,
  dragCells,
  onCrumb,
  onCookie,
  placementMode = 'both',
  visuals = 'full',
  patterned = false,
  view,
  onViewChange,
  canvas,
  onTap,
  onAlt,
  onPaint,
  onPreview,
  onNotice,
}: BoardProps) {
  const { size, regions } = game.puzzle;
  const total = size * size;
  const [focusedCell, setFocusedCell] = useState(0);
  const [rootW, setRootW] = useState(0);
  const activeCell = focusedCell < total ? focusedCell : 0;
  const cellRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const gridRef = useRef<HTMLDivElement | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const windowCleanupRef = useRef<(() => void) | null>(null);
  const machineRef = useRef<GestureMachine | null>(null);
  const isOverlay = visuals === 'overlay';
  const moveMode = isOverlay && view?.moveMode === true;
  const prevVisualsRef = useRef(visuals);
  const prevMoveModeRef = useRef(moveMode);
  const pendingScrollRef = useRef<PendingScroll | null>(null);

  const latestRef = useRef({
    placementMode,
    onTap,
    onAlt,
    onPaint,
    onPreview,
    onNotice,
  });

  useEffect(() => {
    latestRef.current = {
      placementMode,
      onTap,
      onAlt,
      onPaint,
      onPreview,
      onNotice,
    };
  });

  const detachWindowListeners = useCallback(() => {
    windowCleanupRef.current?.();
    windowCleanupRef.current = null;
  }, []);

  const cancelGesture = useCallback(() => {
    detachWindowListeners();
    activePointerIdRef.current = null;
    machineRef.current?.cancel();
  }, [detachWindowListeners]);

  useEffect(() => {
    window.addEventListener('blur', cancelGesture);
    return () => {
      window.removeEventListener('blur', cancelGesture);
      cancelGesture();
    };
  }, [cancelGesture]);

  useEffect(() => {
    const el = rootRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      setRootW(entry.contentRect.width);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (prevVisualsRef.current === visuals) return;
    prevVisualsRef.current = visuals;
    cancelGesture();
  }, [visuals, cancelGesture]);

  useEffect(() => {
    if (prevMoveModeRef.current === moveMode) return;
    prevMoveModeRef.current = moveMode;
    cancelGesture();
  }, [moveMode, cancelGesture]);

  function getMachine(): GestureMachine {
    if (machineRef.current === null) {
      machineRef.current = createGestureMachine(
        {
          onTap: (cell) => latestRef.current.onTap?.(cell),
          onAlt: (cell) => latestRef.current.onAlt?.(cell),
          onPaint: (cells, add) => latestRef.current.onPaint?.(cells, add),
          onPreview: (cells) => latestRef.current.onPreview?.(cells),
          onNotice: (message) => latestRef.current.onNotice?.(message),
        },
        () => latestRef.current.placementMode,
        windowClock,
      );
    }
    return machineRef.current;
  }

  function isActivePointer(pointerId: number): boolean {
    return (
      activePointerIdRef.current !== null &&
      pointerId === activePointerIdRef.current
    );
  }

  function attachWindowListeners(): void {
    detachWindowListeners();

    const handleWindowPointerUp = (event: PointerEvent) => {
      if (!isActivePointer(event.pointerId)) return;
      detachWindowListeners();
      activePointerIdRef.current = null;
      getMachine().up();
    };

    const handleWindowPointerCancel = (event: PointerEvent) => {
      if (!isActivePointer(event.pointerId)) return;
      detachWindowListeners();
      activePointerIdRef.current = null;
      getMachine().cancel();
    };

    window.addEventListener('pointerup', handleWindowPointerUp);
    window.addEventListener('pointercancel', handleWindowPointerCancel);

    windowCleanupRef.current = () => {
      window.removeEventListener('pointerup', handleWindowPointerUp);
      window.removeEventListener('pointercancel', handleWindowPointerCancel);
    };
  }

  function handleCellPointerDown(
    cell: number,
    event: ReactPointerEvent<HTMLButtonElement>,
  ): void {
    if (event.button !== 0) return;
    if (moveMode && event.pointerType !== 'mouse') return;
    if (activePointerIdRef.current !== null) return;

    try {
      event.currentTarget.releasePointerCapture?.(event.pointerId);
    } catch {
      // Ignore when pointer capture is not active on this target.
    }

    activePointerIdRef.current = event.pointerId;
    attachWindowListeners();
    getMachine().down(cell, game.cells[cell]);
  }

  function handleCellPointerEnter(
    cell: number,
    event: ReactPointerEvent<HTMLButtonElement>,
  ): void {
    if (!isActivePointer(event.pointerId)) return;
    getMachine().enter(cell);
  }

  function handleGridPointerMove(
    event: ReactPointerEvent<HTMLDivElement>,
  ): void {
    if (!isActivePointer(event.pointerId)) return;
    if (typeof document.elementFromPoint !== 'function') return;
    const hit = document.elementFromPoint(event.clientX, event.clientY);
    const cellEl = hit?.closest('[data-cell]');
    if (!cellEl || !gridRef.current?.contains(cellEl)) return;
    const raw = cellEl.getAttribute('data-cell');
    if (raw === null) return;
    const cell = Number(raw);
    if (!Number.isInteger(cell)) return;
    getMachine().enter(cell);
  }

  function handleGridBlur(event: FocusEvent<HTMLDivElement>): void {
    if (event.currentTarget.contains(event.relatedTarget)) return;
    cancelGesture();
  }

  const hintSet = new Set(hintCells);
  const conflictSet = new Set(conflictCells);
  const dragSet = new Set(dragCells);

  const zoom = isOverlay && view !== undefined ? view.zoom : 1;
  const showToolbar =
    isOverlay && view !== undefined && onViewChange !== undefined;
  const layout = trayLayout(size, rootW, isOverlay, zoom);

  useLayoutEffect(() => {
    const pending = pendingScrollRef.current;
    pendingScrollRef.current = null;
    const el = rootRef.current;
    if (!pending || !el) return;
    if (pending.type === 'fit') {
      el.scrollLeft = 0;
      el.scrollTop = 0;
      return;
    }
    const next = scrollAfterZoom(
      { left: pending.left, top: pending.top },
      { w: pending.vw, h: pending.vh },
      { w: pending.bw, h: pending.bh },
      { w: el.scrollWidth, h: el.scrollHeight },
    );
    el.scrollLeft = next.left;
    el.scrollTop = next.top;
  }, [zoom]);

  const handleZoomStep = (dir: 1 | -1) => {
    if (!view || !onViewChange) return;
    const el = rootRef.current;
    if (el) {
      pendingScrollRef.current = {
        type: 'zoom',
        left: el.scrollLeft,
        top: el.scrollTop,
        vw: el.clientWidth,
        vh: el.clientHeight,
        bw: el.scrollWidth,
        bh: el.scrollHeight,
      };
    }
    onViewChange({ ...view, zoom: stepZoom(view.zoom, dir) });
  };

  const handleFit = () => {
    if (!view || !onViewChange) return;
    if (view.zoom === 1 && rootRef.current) {
      rootRef.current.scrollLeft = 0;
      rootRef.current.scrollTop = 0;
    } else {
      pendingScrollRef.current = { type: 'fit' };
    }
    onViewChange({ ...view, zoom: 1 });
  };

  const handleToggleMove = () => {
    if (!view || !onViewChange) return;
    onViewChange({ ...view, moveMode: !view.moveMode });
  };

  const contentStyle: CSSProperties | undefined = isOverlay
    ? {
        minWidth: layout.canvasW,
        height: layout.canvasH,
        paddingLeft: layout.rimPx,
        paddingRight: layout.rimPx,
        paddingTop: (layout.canvasH - layout.gridPxH) / 2,
      }
    : undefined;

  const gridScaled = isOverlay && view !== undefined && view.zoom > 1;
  const gridStyle: TrayStyle = {
    '--tray-min': gridScaled ? `${layout.gridPxW}px` : `${size * 32}px`,
    '--tray-max': gridScaled ? `${layout.gridPxW}px` : `${size * 44}px`,
    '--n': String(size),
    ...(isOverlay
      ? {
          transform: `scaleY(${SQUASH})`,
          transformOrigin: 'top',
        }
      : {}),
  };

  function moveFocus(next: number) {
    setFocusedCell(next);
    cellRefs.current[next]?.focus();
  }

  function handleKeyDown(
    cell: number,
    event: KeyboardEvent<HTMLButtonElement>,
  ) {
    const row = Math.floor(cell / size);
    const col = cell % size;

    switch (event.key) {
      case 'ArrowRight':
        event.preventDefault();
        if (col + 1 < size) moveFocus(cell + 1);
        return;
      case 'ArrowLeft':
        event.preventDefault();
        if (col > 0) moveFocus(cell - 1);
        return;
      case 'ArrowDown':
        event.preventDefault();
        if (row + 1 < size) moveFocus(cell + size);
        return;
      case 'ArrowUp':
        event.preventDefault();
        if (row > 0) moveFocus(cell - size);
        return;
      case ' ':
        event.preventDefault();
        onCrumb(cell);
        return;
      case 'Enter':
        event.preventDefault();
        onCookie(cell);
        return;
      default:
        return;
    }
  }

  return (
    <div className="flex w-full flex-col gap-2">
      {showToolbar && (
        <TrayViewControls
          zoom={view.zoom}
          maxZoom={ZOOM_MAX}
          moveMode={view.moveMode}
          onZoomIn={() => handleZoomStep(1)}
          onZoomOut={() => handleZoomStep(-1)}
          onFit={handleFit}
          onToggleMove={handleToggleMove}
        />
      )}
      <div
        ref={rootRef}
        className={
          isOverlay && zoom > 1
            ? 'max-h-[70svh] w-full overflow-auto overscroll-contain'
            : 'w-full overflow-auto'
        }
      >
        <div className="relative" style={contentStyle}>
          {rootW > 0 && canvas != null && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2"
              style={{ width: layout.canvasW, height: layout.canvasH }}
            >
              {canvas}
            </div>
          )}
          <div
            ref={gridRef}
            role="grid"
            aria-label={`Baking tray, ${size} by ${size}`}
            style={gridStyle}
            onPointerMove={handleGridPointerMove}
            onBlur={handleGridBlur}
            onContextMenu={(event) => event.preventDefault()}
            className={`mx-auto grid w-full max-w-(--tray-max) min-w-(--tray-min) grid-cols-[repeat(var(--n),minmax(0,1fr))] border-2 border-cocoa select-none ${
              moveMode ? 'touch-pan-x touch-pan-y' : 'touch-none'
            }`}
          >
            {Array.from({ length: size }, (_, r) => (
              <div key={r} role="row" className="contents">
                {Array.from({ length: size }, (_, c) => {
                  const cell = r * size + c;
                  return (
                    <Cell
                      key={cell}
                      cell={cell}
                      state={game.cells[cell]}
                      region={regions[cell]}
                      edges={regionEdges(regions, size, cell)}
                      label={cellLabel(game.puzzle, game.cells, cell, {
                        conflict: conflictSet.has(cell),
                        hint: hintSet.has(cell),
                      })}
                      isHint={hintSet.has(cell)}
                      isConflict={conflictSet.has(cell)}
                      isDrag={dragSet.has(cell)}
                      visuals={visuals}
                      patterned={patterned}
                      tabIndex={cell === activeCell ? 0 : -1}
                      buttonRef={(el) => {
                        cellRefs.current[cell] = el;
                      }}
                      onFocus={() => setFocusedCell(cell)}
                      onKeyDown={(event) => handleKeyDown(cell, event)}
                      onPointerDown={(event) =>
                        handleCellPointerDown(cell, event)
                      }
                      onPointerEnter={(event) =>
                        handleCellPointerEnter(cell, event)
                      }
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
