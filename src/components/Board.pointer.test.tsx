import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DOUBLE_TAP_MS, LONG_PRESS_MS } from '../game/gestures.ts';
import type { PlacementMode } from '../game/settings.ts';
import { easyGame } from '../game/testing.ts';
import { NOTICE_NEED_DOUBLE_TAP } from '../lib/text.ts';
import type { TrayView } from '../scene/model/trayView.ts';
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
    visuals: 'full' | 'overlay';
    view: TrayView;
    onViewChange: (view: TrayView) => void;
    onTap: (cell: number) => void;
    onAlt: (cell: number) => void;
    onPaint: (cells: readonly number[], add: boolean) => void;
    onPreview: (cells: readonly number[]) => void;
    onNotice: (message: string) => void;
  }> = {},
) {
  const game = easyGame();
  const onCrumb = vi.fn();
  const onCookie = vi.fn();
  const onTap = overrides.onTap ?? vi.fn();
  const onAlt = overrides.onAlt ?? vi.fn();
  const onPaint = overrides.onPaint ?? vi.fn();
  const onPreview = overrides.onPreview ?? vi.fn();
  const onNotice = overrides.onNotice ?? vi.fn();

  const view = render(
    <Board
      game={game}
      hintCells={[]}
      conflictCells={[]}
      dragCells={[]}
      onCrumb={onCrumb}
      onCookie={onCookie}
      placementMode={overrides.placementMode ?? 'both'}
      visuals={overrides.visuals}
      view={overrides.view}
      onViewChange={overrides.onViewChange}
      onTap={onTap}
      onAlt={onAlt}
      onPaint={onPaint}
      onPreview={onPreview}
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
    onPaint,
    onPreview,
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

  it('paints three cells on pointerDown, pointerEnter x2, and pointerUp, releasing capture', () => {
    const { cells, onPaint, onPreview } = renderInteractiveBoard();
    const releaseSpy = vi.fn();
    Object.defineProperty(cells[0], 'releasePointerCapture', {
      configurable: true,
      value: releaseSpy,
    });

    fireEvent.pointerDown(cells[0], { pointerId: 1, button: 0 });
    expect(releaseSpy).toHaveBeenCalledWith(1);

    fireEvent.pointerEnter(cells[1], { pointerId: 1 });
    fireEvent.pointerEnter(cells[2], { pointerId: 1 });
    expect(onPreview).toHaveBeenLastCalledWith([0, 1, 2]);

    fireEvent.pointerUp(cells[2], { pointerId: 1, button: 0 });
    expect(onPaint).toHaveBeenCalledTimes(1);
    expect(onPaint).toHaveBeenCalledWith([0, 1, 2], true);
    expect(onPreview).toHaveBeenLastCalledWith([]);
  });

  it('aborts drag on pointerCancel without calling onPaint', () => {
    const { cells, onPaint, onPreview } = renderInteractiveBoard();

    fireEvent.pointerDown(cells[0], { pointerId: 1, button: 0 });
    fireEvent.pointerEnter(cells[1], { pointerId: 1 });
    fireEvent.pointerCancel(window, { pointerId: 1 });

    expect(onPaint).not.toHaveBeenCalled();
    expect(onPreview).toHaveBeenLastCalledWith([]);
  });

  it('extends drag across cells during pointerMove using document.elementFromPoint, including child spans', () => {
    const base = easyGame();
    const nextCells = [...base.cells];
    nextCells[1] = 'crumb';
    const game = { ...base, cells: nextCells };

    const onPaint = vi.fn();
    const onPreview = vi.fn();
    render(
      <Board
        game={game}
        hintCells={[]}
        conflictCells={[]}
        dragCells={[]}
        onCrumb={vi.fn()}
        onCookie={vi.fn()}
        onPaint={onPaint}
        onPreview={onPreview}
        visuals="full"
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
      .mockReturnValueOnce(outsideEl)
      .mockReturnValueOnce(cells[2]);

    Object.defineProperty(document, 'elementFromPoint', {
      configurable: true,
      writable: true,
      value: elementFromPoint,
    });

    fireEvent.pointerDown(cells[0], {
      pointerId: 3,
      button: 0,
      pointerType: 'touch',
    });
    fireEvent.pointerMove(grid, { pointerId: 3, clientX: 40, clientY: 10 });
    fireEvent.pointerMove(grid, { pointerId: 3, clientX: 400, clientY: 10 });
    fireEvent.pointerMove(grid, { pointerId: 3, clientX: 80, clientY: 10 });
    expect(onPreview).toHaveBeenLastCalledWith([0, 1, 2]);

    fireEvent.pointerUp(window, { pointerId: 3, button: 0 });
    expect(onPaint).toHaveBeenCalledTimes(1);
    expect(onPaint).toHaveBeenCalledWith([0, 1, 2], true);
  });

  it('ignores events with a different pointerId', () => {
    const { grid, cells, onPaint, onPreview } = renderInteractiveBoard();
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

    expect(onPaint).not.toHaveBeenCalled();
    expect(onPreview).not.toHaveBeenCalled();

    fireEvent.pointerEnter(cells[1], { pointerId: 1 });
    fireEvent.pointerUp(window, { pointerId: 1, button: 0 });
    expect(onPaint).toHaveBeenCalledTimes(1);
    expect(onPaint).toHaveBeenCalledWith([0, 1], true);
  });

  it('ignores non-primary button presses', () => {
    const { cells, onPaint, onPreview, onTap } = renderInteractiveBoard({
      placementMode: 'long',
    });

    fireEvent.pointerDown(cells[0], { pointerId: 1, button: 2 });
    fireEvent.pointerEnter(cells[1], { pointerId: 1 });
    fireEvent.pointerUp(window, { pointerId: 1, button: 2 });

    expect(onTap).not.toHaveBeenCalled();
    expect(onPaint).not.toHaveBeenCalled();
    expect(onPreview).not.toHaveBeenCalled();
  });

  it('completes a drag on window-level pointerup outside the grid and detaches listeners', () => {
    const removeSpy = vi.spyOn(window, 'removeEventListener');
    const { cells, onPaint, onPreview } = renderInteractiveBoard();

    fireEvent.pointerDown(cells[0], { pointerId: 1, button: 0 });
    fireEvent.pointerEnter(cells[1], { pointerId: 1 });
    fireEvent.pointerUp(window, { pointerId: 1, button: 0 });

    expect(onPaint).toHaveBeenCalledTimes(1);
    expect(onPaint).toHaveBeenCalledWith([0, 1], true);
    expect(onPreview).toHaveBeenLastCalledWith([]);
    expect(removeSpy).toHaveBeenCalledWith('pointerup', expect.any(Function));
    expect(removeSpy).toHaveBeenCalledWith(
      'pointercancel',
      expect.any(Function),
    );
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
        dragCells={[]}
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

    // Focus moving between cells inside the grid does not cancel held tap.
    fireEvent.pointerDown(cells[0], { pointerId: 1, button: 0 });
    fireEvent.pointerUp(window, { pointerId: 1, button: 0 });
    fireEvent.blur(cells[0], { relatedTarget: cells[1] });
    act(() => {
      vi.advanceTimersByTime(DOUBLE_TAP_MS);
    });
    expect(onTap).toHaveBeenCalledTimes(1);
    expect(onTap).toHaveBeenCalledWith(0);

    // Held tap cancelled by grid blur (leaving the grid) and window blur.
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

    // Held tap cancelled on unmount.
    fireEvent.pointerDown(cells[3], { pointerId: 1, button: 0 });
    fireEvent.pointerUp(window, { pointerId: 1, button: 0 });
    unmount();
    act(() => {
      vi.advanceTimersByTime(DOUBLE_TAP_MS);
    });
    expect(onTap).not.toHaveBeenCalled();
  });

  it('supports pointer-down, paint, and tap flows in overlay mode', () => {
    vi.useFakeTimers();
    const { cells, onPaint, onPreview, onTap } = renderInteractiveBoard({
      visuals: 'overlay',
    });

    fireEvent.pointerDown(cells[0], { pointerId: 1, button: 0 });
    fireEvent.pointerEnter(cells[1], { pointerId: 1 });
    fireEvent.pointerEnter(cells[2], { pointerId: 1 });
    expect(onPreview).toHaveBeenLastCalledWith([0, 1, 2]);

    fireEvent.pointerUp(cells[2], { pointerId: 1, button: 0 });
    expect(onPaint).toHaveBeenCalledTimes(1);
    expect(onPaint).toHaveBeenCalledWith([0, 1, 2], true);
    expect(onPreview).toHaveBeenLastCalledWith([]);

    fireEvent.pointerDown(cells[4], { pointerId: 1, button: 0 });
    fireEvent.pointerUp(window, { pointerId: 1, button: 0 });
    act(() => {
      vi.advanceTimersByTime(DOUBLE_TAP_MS);
    });
    expect(onTap).toHaveBeenCalledTimes(1);
    expect(onTap).toHaveBeenCalledWith(4);
  });

  it('swaps touch-none for touch-pan-x touch-pan-y and blocks touch/pen while allowing mouse in Move mode', () => {
    const { grid, cells, onTap, onAlt, onPaint, onPreview, onCrumb, onCookie } =
      renderInteractiveBoard({
        visuals: 'overlay',
        view: { zoom: 1, moveMode: true },
        onViewChange: vi.fn(),
      });

    expect(grid).toHaveClass('touch-pan-x', 'touch-pan-y', 'select-none');
    expect(grid).not.toHaveClass('touch-none');

    for (const pointerType of ['touch', 'pen', ''] as const) {
      fireEvent.pointerDown(cells[0], { pointerId: 1, button: 0, pointerType });
      fireEvent.pointerEnter(cells[1], { pointerId: 1, pointerType });
      fireEvent.pointerUp(window, { pointerId: 1, button: 0, pointerType });
    }

    expect(onTap).not.toHaveBeenCalled();
    expect(onAlt).not.toHaveBeenCalled();
    expect(onPaint).not.toHaveBeenCalled();
    expect(onPreview).not.toHaveBeenCalled();
    expect(onCrumb).not.toHaveBeenCalled();
    expect(onCookie).not.toHaveBeenCalled();

    fireEvent.pointerDown(cells[0], {
      pointerId: 2,
      button: 0,
      pointerType: 'mouse',
    });
    fireEvent.pointerEnter(cells[1], { pointerId: 2, pointerType: 'mouse' });
    fireEvent.pointerUp(window, {
      pointerId: 2,
      button: 0,
      pointerType: 'mouse',
    });

    expect(onPaint).toHaveBeenCalledWith([0, 1], true);
  });

  it('cancels active drag when Move toggles on mid-drag and restores touch paint when Move toggles off', () => {
    const onPaint = vi.fn();
    const onPreview = vi.fn();
    const onViewChange = vi.fn();
    const { game, cells, onCrumb, onCookie, rerender } = renderInteractiveBoard(
      {
        visuals: 'overlay',
        view: { zoom: 1, moveMode: false },
        onViewChange,
        onPaint,
        onPreview,
      },
    );

    fireEvent.pointerDown(cells[0], {
      pointerId: 1,
      button: 0,
      pointerType: 'touch',
    });
    fireEvent.pointerEnter(cells[1], { pointerId: 1, pointerType: 'touch' });
    expect(onPreview).toHaveBeenLastCalledWith([0, 1]);

    rerender(
      <Board
        game={game}
        hintCells={[]}
        conflictCells={[]}
        dragCells={[]}
        onCrumb={onCrumb}
        onCookie={onCookie}
        visuals="overlay"
        view={{ zoom: 1, moveMode: true }}
        onViewChange={onViewChange}
        onPaint={onPaint}
        onPreview={onPreview}
      />,
    );
    fireEvent.pointerUp(window, {
      pointerId: 1,
      button: 0,
      pointerType: 'touch',
    });

    expect(onPreview).toHaveBeenLastCalledWith([]);
    expect(onPaint).not.toHaveBeenCalled();

    rerender(
      <Board
        game={game}
        hintCells={[]}
        conflictCells={[]}
        dragCells={[]}
        onCrumb={onCrumb}
        onCookie={onCookie}
        visuals="overlay"
        view={{ zoom: 1, moveMode: false }}
        onViewChange={onViewChange}
        onPaint={onPaint}
        onPreview={onPreview}
      />,
    );

    fireEvent.pointerDown(cells[2], {
      pointerId: 2,
      button: 0,
      pointerType: 'touch',
    });
    fireEvent.pointerEnter(cells[3], { pointerId: 2, pointerType: 'touch' });
    fireEvent.pointerUp(window, {
      pointerId: 2,
      button: 0,
      pointerType: 'touch',
    });
    expect(onPaint).toHaveBeenCalledWith([2, 3], true);
  });

  it('ignores Move mode in full view', () => {
    const { grid, cells, onPaint } = renderInteractiveBoard({
      visuals: 'full',
      view: { zoom: 1, moveMode: true },
      onViewChange: vi.fn(),
    });

    expect(grid).toHaveClass('touch-none');
    expect(grid).not.toHaveClass('touch-pan-x');

    fireEvent.pointerDown(cells[0], {
      pointerId: 1,
      button: 0,
      pointerType: 'touch',
    });
    fireEvent.pointerEnter(cells[1], { pointerId: 1, pointerType: 'touch' });
    fireEvent.pointerUp(window, {
      pointerId: 1,
      button: 0,
      pointerType: 'touch',
    });
    expect(onPaint).toHaveBeenCalledWith([0, 1], true);
  });
});
