import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { easyGame } from '../game/testing.ts';
import type { GameState } from '../game/types.ts';
import { Board } from './Board.tsx';

function renderBoard(
  overrides: Partial<{
    game: GameState;
    hintCells: readonly number[];
    conflictCells: readonly number[];
    dragCells: readonly number[];
    onCrumb: (cell: number) => void;
    onCookie: (cell: number) => void;
  }> = {},
) {
  const game = overrides.game ?? easyGame();
  const onCrumb = overrides.onCrumb ?? vi.fn();
  const onCookie = overrides.onCookie ?? vi.fn();
  render(
    <Board
      game={game}
      hintCells={overrides.hintCells ?? []}
      conflictCells={overrides.conflictCells ?? []}
      dragCells={overrides.dragCells ?? []}
      onCrumb={onCrumb}
      onCookie={onCookie}
    />,
  );
  return { game, onCrumb, onCookie };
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

    expect(cells[2]).toHaveAttribute('data-drag', 'true');
    expect(cells[3]).toHaveAttribute('data-hint', 'true');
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
});
