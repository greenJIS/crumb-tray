import {
  type CSSProperties,
  type FocusEvent,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  type Clock,
  createGestureMachine,
  type GestureMachine,
} from '../game/gestures.ts';
import type { PlacementMode } from '../game/settings.ts';
import type { GameState } from '../game/types.ts';
import { cellLabel } from '../lib/text.ts';
import { Cell } from './Cell.tsx';

export interface BoardProps {
  readonly game: GameState;
  readonly hintCells: readonly number[];
  readonly conflictCells: readonly number[];
  readonly onCrumb: (cell: number) => void;
  readonly onCookie: (cell: number) => void;
  readonly placementMode?: PlacementMode;
  readonly patterned?: boolean;
  readonly onTap?: (cell: number) => void;
  readonly onAlt?: (cell: number) => void;
  readonly onNotice?: (message: string) => void;
}

const windowClock: Clock = {
  setTimeout: (fn, ms) => window.setTimeout(fn, ms),
  clearTimeout: (id) => window.clearTimeout(id),
};

type GridStyle = CSSProperties & {
  '--n': string;
};

export function Board({
  game,
  hintCells,
  conflictCells,
  onCrumb,
  onCookie,
  placementMode = 'both',
  patterned = false,
  onTap,
  onAlt,
  onNotice,
}: BoardProps) {
  const { size, regions } = game.puzzle;
  const total = size * size;
  const dense = size >= 11;
  const [focusedCell, setFocusedCell] = useState(0);
  const activeCell = focusedCell < total ? focusedCell : 0;
  const cellRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const gridRef = useRef<HTMLDivElement | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const windowCleanupRef = useRef<(() => void) | null>(null);
  const machineRef = useRef<GestureMachine | null>(null);

  const latestRef = useRef({
    placementMode,
    onTap,
    onAlt,
    onNotice,
  });

  useEffect(() => {
    latestRef.current = {
      placementMode,
      onTap,
      onAlt,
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

  function getMachine(): GestureMachine {
    if (machineRef.current === null) {
      machineRef.current = createGestureMachine(
        {
          onTap: (cell) => latestRef.current.onTap?.(cell),
          onAlt: (cell) => latestRef.current.onAlt?.(cell),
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
    if (activePointerIdRef.current !== null) return;

    try {
      event.currentTarget.releasePointerCapture?.(event.pointerId);
    } catch {
      // Ignore when pointer capture is not active on this target.
    }

    activePointerIdRef.current = event.pointerId;
    attachWindowListeners();
    getMachine().down(cell);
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
    if (!cellEl || !gridRef.current?.contains(cellEl)) {
      cancelGesture();
      return;
    }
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

  function moveFocus(next: number) {
    setFocusedCell(next);
    cellRefs.current[next]?.focus();
  }

  function handleKeyDown(
    cell: number,
    event: KeyboardEvent<HTMLButtonElement>,
  ) {
    if (event.altKey) return;
    const row = Math.floor(cell / size);
    const col = cell % size;
    const mod = event.ctrlKey || event.metaKey;

    if (event.key === 'Home') {
      event.preventDefault();
      moveFocus(mod ? 0 : row * size);
      return;
    }
    if (event.key === 'End') {
      event.preventDefault();
      moveFocus(mod ? total - 1 : row * size + size - 1);
      return;
    }
    if (mod) return;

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
      case 'Backspace':
      case 'Delete':
        event.preventDefault();
        if (game.cells[cell] === 'crumb') {
          onCrumb(cell);
        }
        return;
      default:
        return;
    }
  }

  const hintSet = new Set(hintCells);
  const conflictSet = new Set(conflictCells);
  const gridStyle: GridStyle = { '--n': String(size) };

  return (
    <div className="w-full rounded-[18px] border-2 border-tray-rim bg-tray-wood p-2 shadow-[0_7px_0_var(--color-tray-lip),inset_0_2px_0_rgba(255,255,255,0.32)]">
      <div className="rounded-[10px] bg-tray-bed p-1">
        <div
          ref={gridRef}
          role="grid"
          aria-label={`Baking tray, ${size} by ${size}`}
          style={gridStyle}
          onPointerMove={handleGridPointerMove}
          onBlur={handleGridBlur}
          onContextMenu={(event) => event.preventDefault()}
          className="grid w-full touch-none grid-cols-[repeat(var(--n),minmax(0,1fr))] gap-[2px] select-none"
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
                    label={cellLabel(game.puzzle, game.cells, cell, {
                      conflict: conflictSet.has(cell),
                      hint: hintSet.has(cell),
                    })}
                    dense={dense}
                    isHint={hintSet.has(cell)}
                    isConflict={conflictSet.has(cell)}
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
  );
}
