import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { easyGame } from '../game/testing.ts';
import type { GameState } from '../game/types.ts';
import { SQUASH } from '../scene/model/constants.ts';
import { trayLayout } from '../scene/model/trayLayout.ts';
import { setResizeWidth } from '../test/setup.ts';
import { Board } from './Board.tsx';

function gameOfSize(size: number): GameState {
  const base = easyGame();
  const regions = Array.from({ length: size * size }, (_, i) =>
    Math.floor(i / size),
  );
  const solution = Array.from({ length: size }, (_, r) => r);
  return {
    ...base,
    puzzle: { size, regions, solution },
    cells: Array.from({ length: size * size }, () => 'empty'),
  };
}

function renderBoard(
  overrides: Partial<{
    game: GameState;
    hintCells: readonly number[];
    conflictCells: readonly number[];
    dragCells: readonly number[];
    onCrumb: (cell: number) => void;
    onCookie: (cell: number) => void;
    onPaint: (cells: readonly number[], add: boolean) => void;
    onPreview: (cells: readonly number[]) => void;
    visuals: 'full' | 'overlay';
    patterned: boolean;
    canvas: ReactNode;
  }> = {},
) {
  const game = overrides.game ?? easyGame();
  const onCrumb = overrides.onCrumb ?? vi.fn();
  const onCookie = overrides.onCookie ?? vi.fn();
  const view = render(
    <Board
      game={game}
      hintCells={overrides.hintCells ?? []}
      conflictCells={overrides.conflictCells ?? []}
      dragCells={overrides.dragCells ?? []}
      onCrumb={onCrumb}
      onCookie={onCookie}
      onPaint={overrides.onPaint}
      onPreview={overrides.onPreview}
      visuals={overrides.visuals}
      patterned={overrides.patterned}
      canvas={overrides.canvas}
    />,
  );
  return { ...view, game, onCrumb, onCookie };
}

describe('Board', () => {
  it('renders a grid with size*size gridcells inside rows', () => {
    const { game } = renderBoard();
    const { size } = game.puzzle;

    const grid = screen.getByRole('grid', {
      name: `Baking tray, ${size} by ${size}`,
    });
    expect(grid).toBeInTheDocument();

    const rows = within(grid).getAllByRole('row');
    expect(rows).toHaveLength(size);

    const cells = within(grid).getAllByRole('gridcell');
    expect(cells).toHaveLength(size * size);

    rows.forEach((row, r) => {
      const rowCells = within(row).getAllByRole('gridcell');
      expect(rowCells).toHaveLength(size);
      rowCells.forEach((cell, c) => {
        expect(cell).toHaveAttribute('data-cell', String(r * size + c));
      });
    });
  });

  it('labels the first cell and reflects locked state in accessible label', () => {
    const base = easyGame();
    const cells = [...base.cells];
    cells[1] = 'locked';
    const game: GameState = { ...base, cells };

    renderBoard({ game });

    const gridCells = screen.getAllByRole('gridcell');
    expect(gridCells[0]).toHaveAccessibleName(/^row 1, column 1, region /);
    expect(gridCells[1]).toHaveAccessibleName(/locked crumb$/);
    expect(gridCells[1]).toHaveAttribute('data-state', 'locked');
  });

  it('sets data-hint, data-conflict, and data-drag only on matching cells', () => {
    renderBoard({
      hintCells: [0, 3],
      conflictCells: [1],
      dragCells: [2],
    });

    const cells = screen.getAllByRole('gridcell');
    expect(cells[0]).toHaveAttribute('data-hint', 'true');
    expect(cells[0]).not.toHaveAttribute('data-conflict');
    expect(cells[0]).not.toHaveAttribute('data-drag');

    expect(cells[1]).toHaveAttribute('data-conflict', 'true');
    expect(cells[1]).not.toHaveAttribute('data-hint');
    expect(cells[1]).toHaveAccessibleName(/, conflict$/);

    expect(cells[2]).toHaveAttribute('data-drag', 'true');
    expect(cells[3]).toHaveAttribute('data-hint', 'true');
    expect(cells[3]).toHaveAccessibleName(/, hint$/);
    expect(cells[4]).not.toHaveAttribute('data-hint');
    expect(cells[4]).not.toHaveAttribute('data-conflict');
    expect(cells[4]).not.toHaveAttribute('data-drag');
  });

  it('uses roving tabIndex and moves it when another cell receives focus', () => {
    renderBoard();

    const cells = screen.getAllByRole('gridcell');
    const tabbableBefore = cells.filter(
      (cell) => cell.getAttribute('tabindex') === '0',
    );
    expect(tabbableBefore).toHaveLength(1);
    expect(cells[0]).toHaveAttribute('tabindex', '0');
    expect(cells[4]).toHaveAttribute('tabindex', '-1');

    act(() => {
      cells[4].focus();
    });

    const tabbableAfter = cells.filter(
      (cell) => cell.getAttribute('tabindex') === '0',
    );
    expect(tabbableAfter).toHaveLength(1);
    expect(cells[4]).toHaveAttribute('tabindex', '0');
    expect(cells[0]).toHaveAttribute('tabindex', '-1');
  });

  it('navigates with arrow keys and stops at every edge', async () => {
    const user = userEvent.setup();
    const { game } = renderBoard();
    const { size } = game.puzzle;
    const cells = screen.getAllByRole('gridcell');

    cells[0].focus();
    expect(cells[0]).toHaveFocus();

    await user.keyboard('{ArrowLeft}');
    expect(cells[0]).toHaveFocus();

    await user.keyboard('{ArrowUp}');
    expect(cells[0]).toHaveFocus();

    await user.keyboard('{ArrowRight}');
    expect(cells[1]).toHaveFocus();

    await user.keyboard('{ArrowDown}');
    expect(cells[size + 1]).toHaveFocus();

    await user.keyboard('{ArrowLeft}');
    expect(cells[size]).toHaveFocus();

    await user.keyboard('{ArrowUp}');
    expect(cells[0]).toHaveFocus();

    // Stop at right edge
    cells[size - 1].focus();
    await user.keyboard('{ArrowRight}');
    expect(cells[size - 1]).toHaveFocus();

    // Stop at bottom edge
    const last = size * size - 1;
    cells[last].focus();
    await user.keyboard('{ArrowDown}');
    expect(cells[last]).toHaveFocus();
  });

  it('calls onCrumb on Space, onCookie on Enter, ignores other keys, and prevents default', async () => {
    const user = userEvent.setup();
    const onCrumb = vi.fn();
    const onCookie = vi.fn();
    renderBoard({ onCrumb, onCookie });

    const cells = screen.getAllByRole('gridcell');
    cells[2].focus();

    await user.keyboard('a');
    expect(onCrumb).not.toHaveBeenCalled();
    expect(onCookie).not.toHaveBeenCalled();

    await user.keyboard(' ');
    expect(onCrumb).toHaveBeenCalledTimes(1);
    expect(onCrumb).toHaveBeenCalledWith(2);
    expect(onCookie).not.toHaveBeenCalled();

    await user.keyboard('{Enter}');
    expect(onCookie).toHaveBeenCalledTimes(1);
    expect(onCookie).toHaveBeenCalledWith(2);

    const spaceNotCancelled = fireEvent.keyDown(cells[2], { key: ' ' });
    expect(spaceNotCancelled).toBe(false);

    const enterNotCancelled = fireEvent.keyDown(cells[2], { key: 'Enter' });
    expect(enterNotCancelled).toBe(false);
  });

  it('omits cell mark spans and applies SQUASH transform with top origin in overlay mode', () => {
    const base = easyGame();
    const cells = [...base.cells];
    cells[0] = 'crumb';
    cells[1] = 'cookie';
    cells[2] = 'locked';
    const game: GameState = { ...base, cells };

    renderBoard({ game, visuals: 'overlay' });

    const grid = screen.getByRole('grid');
    const gridCells = within(grid).getAllByRole('gridcell');
    for (const cell of gridCells) {
      expect(cell.querySelector('span')).toBeNull();
    }
    const scaleMatch = /^scaleY\(([^)]+)\)$/.exec(grid.style.transform);
    expect(scaleMatch).not.toBeNull();
    expect(Number(scaleMatch?.[1])).toBeCloseTo(SQUASH, 5);
    expect(grid.style.transformOrigin).toBe('top');
  });

  it('renders canvas slot only when root width is positive and outside role="grid"', () => {
    renderBoard({
      visuals: 'overlay',
      canvas: <div data-testid="canvas-node" />,
    });

    expect(screen.queryByTestId('canvas-node')).not.toBeInTheDocument();

    act(() => {
      setResizeWidth(328);
    });

    const canvasNode = screen.getByTestId('canvas-node');
    expect(canvasNode).toBeInTheDocument();
    expect(canvasNode.parentElement).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByRole('grid')).not.toContainElement(canvasNode);
  });

  it('keeps no transform on grid and no padding on content div in full mode', () => {
    renderBoard({ visuals: 'full' });

    act(() => {
      setResizeWidth(328);
    });

    const grid = screen.getByRole('grid');
    const contentDiv = grid.parentElement;
    expect(grid.style.transform).toBe('');
    expect(contentDiv?.style.paddingTop).toBe('');
    expect(contentDiv?.style.paddingLeft).toBe('');
    expect(contentDiv?.style.paddingRight).toBe('');
    expect(contentDiv?.style.minWidth).toBe('');
    expect(contentDiv?.style.height).toBe('');
  });

  it('aligns canvas slot and content minWidth with trayLayout for size 6 and size 16', () => {
    const size6Layout = trayLayout(6, 328, true);
    const { unmount } = renderBoard({
      game: gameOfSize(6),
      visuals: 'overlay',
      canvas: <div data-testid="canvas-node" />,
    });

    act(() => {
      setResizeWidth(328);
    });

    const grid6 = screen.getByRole('grid');
    const content6 = grid6.parentElement;
    const slot6 = screen.getByTestId('canvas-node').parentElement;
    expect(slot6).toHaveClass('left-1/2', '-translate-x-1/2');
    expect(slot6?.style.width).toBe(`${size6Layout.canvasW}px`);
    expect(parseFloat(slot6?.style.height ?? '')).toBeCloseTo(
      size6Layout.canvasH,
      2,
    );
    expect(content6?.style.minWidth).toBe(`${size6Layout.canvasW}px`);
    expect(parseFloat(content6?.style.paddingLeft ?? '')).toBeCloseTo(
      size6Layout.rimPx,
      2,
    );
    expect(parseFloat(content6?.style.paddingRight ?? '')).toBeCloseTo(
      size6Layout.rimPx,
      2,
    );
    expect(parseFloat(content6?.style.paddingTop ?? '')).toBeCloseTo(
      (size6Layout.canvasH - size6Layout.gridPxH) / 2,
      2,
    );

    unmount();

    renderBoard({
      game: gameOfSize(16),
      visuals: 'overlay',
      canvas: <div data-testid="canvas-node-16" />,
    });

    act(() => {
      setResizeWidth(328);
    });

    const content16 = screen.getByRole('grid').parentElement;
    expect(content16?.style.minWidth).toBe(`${(16 + 1.2) * 32}px`);
  });

  it('updates content height on resize while keeping --tray-max at 352px for size 8 overlay', () => {
    renderBoard({
      game: gameOfSize(8),
      visuals: 'overlay',
    });

    act(() => {
      setResizeWidth(328);
    });

    const grid = screen.getByRole('grid');
    const contentDiv = grid.parentElement;
    expect(grid.style.getPropertyValue('--tray-max')).toBe('352px');
    const heightAt328 = contentDiv?.style.height ?? '';
    expect(parseFloat(heightAt328)).toBeCloseTo(
      trayLayout(8, 328, true).canvasH,
      2,
    );

    act(() => {
      setResizeWidth(300);
    });

    const heightAt300 = contentDiv?.style.height ?? '';
    expect(grid.style.getPropertyValue('--tray-max')).toBe('352px');
    expect(heightAt300).not.toBe(heightAt328);
    expect(parseFloat(heightAt300)).toBeCloseTo(
      trayLayout(8, 300, true).canvasH,
      2,
    );
  });

  it('cancels active drag when visuals changes and does not paint on release', () => {
    const onPaint = vi.fn();
    const onPreview = vi.fn();
    const { game, onCrumb, onCookie, rerender } = renderBoard({
      visuals: 'full',
      onPaint,
      onPreview,
    });

    const cells = screen.getAllByRole('gridcell');
    fireEvent.pointerDown(cells[0], { pointerId: 1, button: 0 });

    rerender(
      <Board
        game={game}
        hintCells={[]}
        conflictCells={[]}
        dragCells={[]}
        onCrumb={onCrumb}
        onCookie={onCookie}
        onPaint={onPaint}
        onPreview={onPreview}
        visuals="overlay"
      />,
    );

    fireEvent.pointerUp(window, { pointerId: 1, button: 0 });

    expect(onPreview).toHaveBeenCalledTimes(1);
    expect(onPreview).toHaveBeenCalledWith([]);
    expect(onPaint).not.toHaveBeenCalled();
  });

  it('passes patterned to cells so same-region cells share pattern classes and different regions differ', () => {
    const { container, unmount } = renderBoard({
      patterned: true,
      visuals: 'overlay',
    });

    const region0 = container.querySelectorAll('[data-region="0"]');
    const region1 = container.querySelectorAll('[data-region="1"]');
    expect(region0.length).toBeGreaterThan(0);
    expect(region1.length).toBeGreaterThan(0);

    for (const cell of region0) {
      expect(cell).toHaveClass('pattern-h', 'pattern-thin');
    }
    for (const cell of region1) {
      expect(cell).toHaveClass('pattern-h', 'pattern-thick');
    }

    unmount();

    const plain = renderBoard({ patterned: false, visuals: 'overlay' });
    for (const cell of plain.container.querySelectorAll('[role="gridcell"]')) {
      expect(cell.className).not.toMatch(/pattern-/);
    }
  });
});
