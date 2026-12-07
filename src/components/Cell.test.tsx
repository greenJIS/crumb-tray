import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { CellProps } from './Cell.tsx';
import { Cell } from './Cell.tsx';
import { REGION_PATTERN } from './regionStyles.ts';

function makeProps(overrides: Partial<CellProps> = {}): CellProps {
  return {
    cell: 4,
    state: 'empty',
    region: 2,
    label: 'row 1, column 5, region 3, empty',
    isHint: false,
    isConflict: false,
    tabIndex: -1,
    buttonRef: vi.fn(),
    onFocus: vi.fn(),
    onKeyDown: vi.fn(),
    ...overrides,
  };
}

describe('Cell', () => {
  it('renders region background, concentric tile radius, and conflict ring', () => {
    render(
      <Cell
        {...makeProps({
          state: 'cookie',
          isConflict: true,
        })}
      />,
    );

    const cell = screen.getByRole('gridcell', {
      name: 'row 1, column 5, region 3, empty',
    });
    expect(cell).toHaveAttribute('data-state', 'cookie');
    expect(cell).toHaveAttribute('data-region', '2');
    expect(cell).toHaveAttribute('data-conflict', 'true');
    expect(cell).toHaveClass('bg-region-2', 'rounded-[5px]', 'ring-conflict');
    expect(cell.className).not.toMatch(/\bborder-[trbl]-/);
    expect(cell.querySelector('svg')).toBeInTheDocument();
  });

  it('uses 3px corner radius when dense is true', () => {
    render(<Cell {...makeProps({ dense: true })} />);
    const cell = screen.getByRole('gridcell');
    expect(cell).toHaveClass('rounded-[3px]');
  });

  it('renders crumb dot, red X locked SVG, and pulsing hint ring', () => {
    const { rerender } = render(
      <Cell
        {...makeProps({
          state: 'crumb',
          isHint: true,
        })}
      />,
    );

    const cell = screen.getByRole('gridcell');
    expect(cell.querySelector('span')).toBeInTheDocument();
    expect(cell).toHaveClass('ring-focus', 'motion-reduce:animate-none');

    rerender(<Cell {...makeProps({ state: 'locked' })} />);
    expect(cell.querySelector('svg')).toBeInTheDocument();
    expect(cell.querySelector('span')).toBeNull();
  });

  it('adds REGION_PATTERN classes only for empty and crumb when patterned is true', () => {
    const expectedClasses = REGION_PATTERN[2].split(' ');
    const { rerender } = render(
      <Cell
        {...makeProps({
          state: 'empty',
          region: 2,
          patterned: true,
        })}
      />,
    );

    const cell = screen.getByRole('gridcell');
    expect(cell).toHaveClass(...expectedClasses);

    rerender(
      <Cell
        {...makeProps({
          state: 'crumb',
          region: 2,
          patterned: true,
        })}
      />,
    );
    expect(cell).toHaveClass(...expectedClasses);

    for (const [state, patterned] of [
      ['cookie', true],
      ['locked', true],
      ['empty', false],
      ['crumb', false],
      ['empty', undefined],
    ] as const) {
      rerender(
        <Cell
          {...makeProps({
            state,
            region: 2,
            patterned,
          })}
        />,
      );
      expect(cell.className).not.toMatch(/pattern-/);
    }
  });

  it('falls back cleanly when region is out of range with patterned true', () => {
    render(
      <Cell
        {...makeProps({
          state: 'empty',
          region: 16,
          patterned: true,
        })}
      />,
    );

    const cell = screen.getByRole('gridcell');
    expect(cell.className).not.toContain('undefined');
    expect(cell.className).not.toMatch(/pattern-/);
  });
});
