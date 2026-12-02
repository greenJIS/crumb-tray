import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { CellProps } from './Cell.tsx';
import { Cell } from './Cell.tsx';

function makeProps(overrides: Partial<CellProps> = {}): CellProps {
  return {
    cell: 4,
    state: 'empty',
    region: 2,
    edges: { top: true, right: false, bottom: false, left: true },
    label: 'row 1, column 5, region 3, empty',
    isHint: false,
    isConflict: false,
    isDrag: false,
    tabIndex: -1,
    buttonRef: vi.fn(),
    onFocus: vi.fn(),
    onKeyDown: vi.fn(),
    ...overrides,
  };
}

describe('Cell', () => {
  it('omits mark spans and region background in overlay mode while keeping semantics and conflict ring', () => {
    render(
      <Cell
        {...makeProps({
          state: 'cookie',
          isConflict: true,
          visuals: 'overlay',
        })}
      />,
    );

    const cell = screen.getByRole('gridcell', {
      name: 'row 1, column 5, region 3, empty',
    });
    expect(cell).toHaveAttribute('data-state', 'cookie');
    expect(cell).toHaveAttribute('data-region', '2');
    expect(cell).toHaveAttribute('data-conflict', 'true');
    expect(cell.querySelector('span')).toBeNull();
    expect(cell.className).not.toMatch(/bg-region-/);
    expect(cell.className).not.toContain('bg-cream');
    expect(cell).toHaveClass('ring-conflict');
    expect(cell).toHaveClass('border-t-2', 'border-t-cocoa', 'border-l-2');
  });

  it('omits crumb and locked spans in overlay mode and keeps hint ring', () => {
    const { rerender } = render(
      <Cell
        {...makeProps({
          state: 'crumb',
          isHint: true,
          visuals: 'overlay',
        })}
      />,
    );

    const cell = screen.getByRole('gridcell');
    expect(cell.querySelector('span')).toBeNull();
    expect(cell).toHaveClass('ring-cocoa');

    rerender(
      <Cell
        {...makeProps({
          state: 'locked',
          visuals: 'overlay',
        })}
      />,
    );
    expect(cell.querySelector('span')).toBeNull();
  });

  it('uses bg-cocoa/15 instead of brightness-90 for drag highlight in overlay mode', () => {
    render(
      <Cell
        {...makeProps({
          isDrag: true,
          visuals: 'overlay',
        })}
      />,
    );

    const cell = screen.getByRole('gridcell');
    expect(cell).toHaveAttribute('data-drag', 'true');
    expect(cell).toHaveClass('bg-cocoa/15');
    expect(cell).not.toHaveClass('brightness-90');
  });

  it('keeps full visuals output unchanged when visuals="full" or omitted', () => {
    const { rerender } = render(
      <Cell
        {...makeProps({
          state: 'crumb',
          isDrag: true,
          visuals: 'full',
        })}
      />,
    );

    const cell = screen.getByRole('gridcell');
    expect(cell.querySelector('span')).not.toBeNull();
    expect(cell).toHaveClass('bg-region-2');
    expect(cell).toHaveClass('brightness-90');
    expect(cell).not.toHaveClass('bg-cocoa/15');

    rerender(
      <Cell
        {...makeProps({
          state: 'crumb',
          isDrag: true,
        })}
      />,
    );
    expect(cell.querySelector('span')).not.toBeNull();
    expect(cell).toHaveClass('bg-region-2');
    expect(cell).toHaveClass('brightness-90');
  });
});
