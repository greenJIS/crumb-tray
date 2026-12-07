import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DOUBLE_TAP_MS, LONG_PRESS_MS } from '../game/gestures.ts';
import type { PlacementMode } from '../game/settings.ts';
import { easyGame } from '../game/testing.ts';
import { NOTICE_NEED_DOUBLE_TAP } from '../lib/text.ts';
import { Board } from './Board.tsx';

if (typeof window.PointerEvent === 'undefined') {
  class PolyfillPointerEvent extends MouseEvent {
    readonly pointerId: number;
    readonly pointerType: string;

    constructor(type: string, params: PointerEventInit = {}) {
      super(type, params);
      this.pointerId = params.pointerId ?? 0;
      this.pointerType = params.pointerType ?? '';
    }
  }
  Object.defineProperty(window, 'PointerEvent', {
    configurable: true,
    writable: true,
    value: PolyfillPointerEvent,
  });
}

function renderInteractiveBoard(
  overrides: Partial<{
    placementMode: PlacementMode;
    onTap: (cell: number) => void;
    onAlt: (cell: number) => void;
    onNotice: (message: string) => void;
  }> = {},
) {
  const game = easyGame();
  const onCrumb = vi.fn();
  const onCookie = vi.fn();
  const onTap = overrides.onTap ?? vi.fn();
  const onAlt = overrides.onAlt ?? vi.fn();
  const onNotice = overrides.onNotice ?? vi.fn();

  const view = render(
    <Board
      game={game}
      hintCells={[]}
      conflictCells={[]}
      onCrumb={onCrumb}
      onCookie={onCookie}
      placementMode={overrides.placementMode ?? 'both'}
      onTap={onTap}
      onAlt={onAlt}
      onNotice={onNotice}
    />,
  );

  return {
    ...view,
    game,
    grid: screen.getByRole('grid'),
    cells: screen.getAllByRole('gridcell'),
    onCrumb,
    onCookie,
    onTap,
    onAlt,
    onNotice,
  };
}

const originalElementFromPointDescriptor = Object.getOwnPropertyDescriptor(
  document,
  'elementFromPoint',
);

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  if (originalElementFromPointDescriptor) {
    Object.defineProperty(
      document,
      'elementFromPoint',
      originalElementFromPointDescriptor,
    );
  } else {
    Reflect.deleteProperty(document, 'elementFromPoint');
  }
});

describe('Board pointer gestures', () => {
  it('sets touch-none select-none on the grid and prevents context menu default', () => {
    const { grid } = renderInteractiveBoard();
    expect(grid).toHaveClass('touch-none', 'select-none');
    const notPrevented = fireEvent.contextMenu(grid);
    expect(notPrevented).toBe(false);
  });

  it('does not mark any cell when dragging left mouse button across cells', () => {
    vi.useFakeTimers();
    const { cells, onTap, onAlt, onCrumb, onCookie } = renderInteractiveBoard();
    const releaseSpy = vi.fn();
    Object.defineProperty(cells[0], 'releasePointerCapture', {
      configurable: true,
      value: releaseSpy,
    });

    fireEvent.pointerDown(cells[0], { pointerId: 1, button: 0 });
    expect(releaseSpy).toHaveBeenCalledWith(1);

    fireEvent.pointerEnter(cells[1], { pointerId: 1 });
    fireEvent.pointerEnter(cells[2], { pointerId: 1 });
    fireEvent.pointerUp(cells[2], { pointerId: 1, button: 0 });
    act(() => {
      vi.advanceTimersByTime(LONG_PRESS_MS);
    });

    expect(onTap).not.toHaveBeenCalled();
    expect(onAlt).not.toHaveBeenCalled();
    expect(onCrumb).not.toHaveBeenCalled();
    expect(onCookie).not.toHaveBeenCalled();
  });

  it('cancels press during pointerMove when pointer moves to another cell or outside the grid', () => {
    vi.useFakeTimers();
    const base = easyGame();
    const nextCells = [...base.cells];
    nextCells[1] = 'crumb';
    const game = { ...base, cells: nextCells };
    const onTap = vi.fn();
    const onAlt = vi.fn();

    render(
      <Board
        game={game}
        hintCells={[]}
        conflictCells={[]}
        onCrumb={vi.fn()}
        onCookie={vi.fn()}
        onTap={onTap}
        onAlt={onAlt}
      />,
    );
    const grid = screen.getByRole('grid');
    const cells = screen.getAllByRole('gridcell');
    const crumbSpan = cells[1].querySelector('span');
    expect(crumbSpan).not.toBeNull();

    const outsideEl = document.createElement('div');
    const elementFromPoint = vi
      .fn()
      .mockReturnValueOnce(crumbSpan)
      .mockReturnValueOnce(outsideEl);

    Object.defineProperty(document, 'elementFromPoint', {
      configurable: true,
      writable: true,
      value: elementFromPoint,
    });

    fireEvent.pointerDown(cells[0], { pointerId: 3, button: 0 });
    fireEvent.pointerMove(grid, { pointerId: 3, clientX: 40, clientY: 10 });
    fireEvent.pointerUp(window, { pointerId: 3, button: 0 });
    act(() => {
      vi.advanceTimersByTime(DOUBLE_TAP_MS);
    });
    expect(onTap).not.toHaveBeenCalled();
    expect(onAlt).not.toHaveBeenCalled();

    fireEvent.pointerDown(cells[2], { pointerId: 4, button: 0 });
    fireEvent.pointerMove(grid, { pointerId: 4, clientX: 400, clientY: 10 });
    fireEvent.pointerUp(window, { pointerId: 4, button: 0 });
    act(() => {
      vi.advanceTimersByTime(DOUBLE_TAP_MS);
    });
    expect(onTap).not.toHaveBeenCalled();
    expect(onAlt).not.toHaveBeenCalled();
  });

  it('fires onTap on click without drag and ignores events from a different pointerId', () => {
    vi.useFakeTimers();
    const { grid, cells, onTap } = renderInteractiveBoard();
    const elementFromPoint = vi.fn().mockReturnValue(cells[4]);
    Object.defineProperty(document, 'elementFromPoint', {
      configurable: true,
      writable: true,
      value: elementFromPoint,
    });

    fireEvent.pointerDown(cells[0], { pointerId: 1, button: 0 });
    fireEvent.pointerDown(cells[5], { pointerId: 2, button: 0 });
    fireEvent.pointerEnter(cells[3], { pointerId: 2 });
    fireEvent.pointerMove(grid, { pointerId: 2, clientX: 20, clientY: 20 });
    fireEvent.pointerUp(window, { pointerId: 2, button: 0 });
    fireEvent.pointerCancel(window, { pointerId: 2 });

    fireEvent.pointerUp(window, { pointerId: 1, button: 0 });
    act(() => {
      vi.advanceTimersByTime(DOUBLE_TAP_MS);
    });
    expect(onTap).toHaveBeenCalledTimes(1);
    expect(onTap).toHaveBeenCalledWith(0);
  });

  it('ignores non-primary button presses', () => {
    const { cells, onTap, onAlt } = renderInteractiveBoard({
      placementMode: 'long',
    });

    fireEvent.pointerDown(cells[0], { pointerId: 1, button: 2 });
    fireEvent.pointerUp(window, { pointerId: 1, button: 2 });

    expect(onTap).not.toHaveBeenCalled();
    expect(onAlt).not.toHaveBeenCalled();
  });

  it('reads latest placementMode and callbacks across rerenders and clears timers on blur and unmount', () => {
    vi.useFakeTimers();
    const firstNotice = vi.fn();
    const secondNotice = vi.fn();
    const onTap = vi.fn();
    const { game, cells, grid, rerender, unmount, onCrumb, onCookie } =
      renderInteractiveBoard({
        placementMode: 'both',
        onTap,
        onNotice: firstNotice,
      });

    rerender(
      <Board
        game={game}
        hintCells={[]}
        conflictCells={[]}
        onCrumb={onCrumb}
        onCookie={onCookie}
        placementMode="double"
        onTap={onTap}
        onNotice={secondNotice}
      />,
    );

    fireEvent.pointerDown(cells[0], { pointerId: 1, button: 0 });
    act(() => {
      vi.advanceTimersByTime(LONG_PRESS_MS);
    });
    fireEvent.pointerUp(window, { pointerId: 1, button: 0 });

    expect(firstNotice).not.toHaveBeenCalled();
    expect(secondNotice).toHaveBeenCalledWith(NOTICE_NEED_DOUBLE_TAP);

    fireEvent.pointerDown(cells[0], { pointerId: 1, button: 0 });
    fireEvent.pointerUp(window, { pointerId: 1, button: 0 });
    fireEvent.blur(cells[0], { relatedTarget: cells[1] });
    act(() => {
      vi.advanceTimersByTime(DOUBLE_TAP_MS);
    });
    expect(onTap).toHaveBeenCalledTimes(1);
    expect(onTap).toHaveBeenCalledWith(0);

    onTap.mockClear();
    fireEvent.pointerDown(cells[2], { pointerId: 1, button: 0 });
    fireEvent.pointerUp(window, { pointerId: 1, button: 0 });
    fireEvent.blur(grid);
    act(() => {
      vi.advanceTimersByTime(DOUBLE_TAP_MS);
    });
    expect(onTap).not.toHaveBeenCalled();

    fireEvent.pointerDown(cells[2], { pointerId: 1, button: 0 });
    fireEvent.pointerUp(window, { pointerId: 1, button: 0 });
    fireEvent(window, new Event('blur'));
    act(() => {
      vi.advanceTimersByTime(DOUBLE_TAP_MS);
    });
    expect(onTap).not.toHaveBeenCalled();

    fireEvent.pointerDown(cells[3], { pointerId: 1, button: 0 });
    fireEvent.pointerUp(window, { pointerId: 1, button: 0 });
    unmount();
    act(() => {
      vi.advanceTimersByTime(DOUBLE_TAP_MS);
    });
    expect(onTap).not.toHaveBeenCalled();
  });
});
