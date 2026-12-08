import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { easyGame } from '../game/testing.ts';
import type { GameState } from '../game/types.ts';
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
    onCrumb: (cell: number) => void;
    onCookie: (cell: number) => void;
    patterned: boolean;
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
      onCrumb={onCrumb}
      onCookie={onCookie}
      patterned={overrides.patterned}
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

  it('sets data-hint and data-conflict only on matching cells', () => {
    renderBoard({
      hintCells: [0, 3],
      conflictCells: [1],
    });

    const cells = screen.getAllByRole('gridcell');
    expect(cells[0]).toHaveAttribute('data-hint', 'true');
    expect(cells[0]).not.toHaveAttribute('data-conflict');

    expect(cells[1]).toHaveAttribute('data-conflict', 'true');
    expect(cells[1]).not.toHaveAttribute('data-hint');
    expect(cells[1]).toHaveAccessibleName(/, conflict$/);

    expect(cells[3]).toHaveAttribute('data-hint', 'true');
    expect(cells[3]).toHaveAccessibleName(/, hint$/);
    expect(cells[4]).not.toHaveAttribute('data-hint');
    expect(cells[4]).not.toHaveAttribute('data-conflict');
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

    cells[size - 1].focus();
    await user.keyboard('{ArrowRight}');
    expect(cells[size - 1]).toHaveFocus();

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

  it('supports Home/End (with Ctrl/Meta board bounds) and clears only crumbs on Backspace/Delete', async () => {
    const user = userEvent.setup();
    const base = easyGame();
    const { size } = base.puzzle;
    const cellsState = [...base.cells];
    cellsState[size + 1] = 'crumb';
    cellsState[size + 2] = 'cookie';
    cellsState[size + 3] = 'locked';
    const game: GameState = { ...base, cells: cellsState };
    const onCrumb = vi.fn();
    renderBoard({ game, onCrumb });

    const cells = screen.getAllByRole('gridcell');
    const last = size * size - 1;
    cells[size + 2].focus();

    await user.keyboard('{Home}');
    expect(cells[size]).toHaveFocus();

    await user.keyboard('{End}');
    expect(cells[size + size - 1]).toHaveFocus();

    fireEvent.keyDown(cells[size + size - 1], { key: 'Home', ctrlKey: true });
    expect(cells[0]).toHaveFocus();

    fireEvent.keyDown(cells[0], { key: 'End', metaKey: true });
    expect(cells[last]).toHaveFocus();

    // Empty cell ignored
    cells[0].focus();
    await user.keyboard('{Backspace}');
    expect(onCrumb).not.toHaveBeenCalled();

    // Crumb cell cleared via onCrumb
    cells[size + 1].focus();
    await user.keyboard('{Backspace}');
    expect(onCrumb).toHaveBeenCalledTimes(1);
    expect(onCrumb).toHaveBeenLastCalledWith(size + 1);

    await user.keyboard('{Delete}');
    expect(onCrumb).toHaveBeenCalledTimes(2);
    expect(onCrumb).toHaveBeenLastCalledWith(size + 1);

    // Cookie & locked cells ignored
    cells[size + 2].focus();
    await user.keyboard('{Delete}');
    cells[size + 3].focus();
    await user.keyboard('{Backspace}');
    expect(onCrumb).toHaveBeenCalledTimes(2);
  });

  it('renders pure 2D Bento tray with concentric bed, uniform 2px gap, and no zoom or scroll', () => {
    const { container } = renderBoard({ game: gameOfSize(6) });

    expect(screen.queryByRole('group', { name: 'Tray view' })).toBeNull();
    expect(container.querySelector('.overflow-auto')).toBeNull();

    const grid = screen.getByRole('grid');
    expect(grid).toHaveClass('w-full', 'gap-[2px]');
    expect(grid.style.transform).toBe('');

    const bed = grid.parentElement;
    expect(bed).toHaveClass('rounded-[10px]', 'bg-tray-bed', 'p-1');
    expect(bed).not.toHaveClass('overflow-hidden');

    const tray = bed?.parentElement;
    expect(tray).toHaveClass('rounded-[18px]', 'bg-tray-wood', 'p-2');

    const cells = within(grid).getAllByRole('gridcell');
    for (const cell of cells) {
      expect(cell).toHaveClass('rounded-[5px]');
      expect(cell.className).not.toMatch(/\bborder-[trbl]-/);
    }
  });

  it('shrinks dense 16x16 grid to 100% width with zero scrollbars and 3px tile corners', () => {
    const { container } = renderBoard({ game: gameOfSize(16) });

    expect(container.querySelector('.overflow-auto')).toBeNull();
    const grid = screen.getByRole('grid');
    expect(grid).toHaveClass('w-full', 'gap-[2px]');
    expect(grid.style.getPropertyValue('--n')).toBe('16');

    const cells = within(grid).getAllByRole('gridcell');
    expect(cells).toHaveLength(256);
    expect(cells[0]).toHaveClass('rounded-[3px]');
  });

  it('renders SVG cookie with pop-in, crumb dot, red X locked mark, and reduced-motion guards', () => {
    const base = easyGame();
    const cells = [...base.cells];
    cells[0] = 'crumb';
    cells[1] = 'cookie';
    cells[2] = 'locked';
    const game: GameState = { ...base, cells };

    renderBoard({ game, hintCells: [3], conflictCells: [4] });

    const gridCells = screen.getAllByRole('gridcell');
    expect(gridCells[0].querySelector('span')).toBeInTheDocument();
    expect(gridCells[0].querySelector('svg')).toBeNull();

    const cookieSvg = gridCells[1].querySelector('svg');
    expect(cookieSvg).toBeInTheDocument();
    expect(cookieSvg).toHaveClass('motion-reduce:animate-none');

    const lockedSvg = gridCells[2].querySelector('svg');
    expect(lockedSvg).toBeInTheDocument();

    expect(gridCells[3]).toHaveClass('motion-reduce:animate-none');
    expect(gridCells[4]).toHaveClass('ring-conflict');
  });

  it('applies colourblind patterns only on empty and crumb cells when patterned is true', () => {
    const base = easyGame();
    const cells = [...base.cells];
    const reg0Index = base.puzzle.regions.findIndex((r) => r === 0);
    const cookieIndex = base.puzzle.regions.findIndex(
      (r, idx) => r === 0 && idx !== reg0Index,
    );
    cells[cookieIndex] = 'cookie';
    const game: GameState = { ...base, cells };

    const { container, unmount } = renderBoard({ game, patterned: true });

    const region0 = container.querySelectorAll('[data-region="0"]');
    expect(region0.length).toBeGreaterThan(1);
    expect(container.querySelector(`[data-cell="${reg0Index}"]`)).toHaveClass(
      'pattern-h',
      'pattern-thin',
    );
    expect(
      container
        .querySelector(`[data-cell="${cookieIndex}"]`)
        ?.className.includes('pattern-'),
    ).toBe(false);

    unmount();

    const plain = renderBoard({ game, patterned: false });
    for (const cell of plain.container.querySelectorAll('[role="gridcell"]')) {
      expect(cell.className).not.toMatch(/pattern-/);
    }
  });
});
