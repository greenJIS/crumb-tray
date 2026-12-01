import {
  type CSSProperties,
  type KeyboardEvent,
  useRef,
  useState,
} from 'react';
import { regionEdges } from '../game/core.ts';
import type { GameState } from '../game/types.ts';
import { cellLabel } from '../lib/text.ts';
import { Cell } from './Cell.tsx';

export interface BoardProps {
  readonly game: GameState;
  readonly hintCells: readonly number[];
  readonly conflictCells: readonly number[];
  readonly dragCells: readonly number[];
  readonly onCrumb: (cell: number) => void;
  readonly onCookie: (cell: number) => void;
}

type TrayStyle = CSSProperties & {
  '--tray-min': string;
  '--tray-max': string;
  '--n': string;
};

export function Board({
  game,
  hintCells,
  conflictCells,
  dragCells,
  onCrumb,
  onCookie,
}: BoardProps) {
  const { size, regions } = game.puzzle;
  const total = size * size;
  const [focusedCell, setFocusedCell] = useState(0);
  const activeCell = focusedCell < total ? focusedCell : 0;
  const cellRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const hintSet = new Set(hintCells);
  const conflictSet = new Set(conflictCells);
  const dragSet = new Set(dragCells);

  const gridStyle: TrayStyle = {
    '--tray-min': `${size * 32}px`,
    '--tray-max': `${size * 44}px`,
    '--n': String(size),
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
    <div className="w-full overflow-auto">
      <div
        role="grid"
        aria-label={`Baking tray, ${size} by ${size}`}
        style={gridStyle}
        className="mx-auto grid w-full max-w-(--tray-max) min-w-(--tray-min) grid-cols-[repeat(var(--n),minmax(0,1fr))] border-2 border-cocoa"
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
                  label={cellLabel(game.puzzle, game.cells, cell)}
                  isHint={hintSet.has(cell)}
                  isConflict={conflictSet.has(cell)}
                  isDrag={dragSet.has(cell)}
                  tabIndex={cell === activeCell ? 0 : -1}
                  buttonRef={(el) => {
                    cellRefs.current[cell] = el;
                  }}
                  onFocus={() => setFocusedCell(cell)}
                  onKeyDown={(event) => handleKeyDown(cell, event)}
                />
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
