import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import {
  TrayViewControls,
  type TrayViewControlsProps,
} from './TrayViewControls.tsx';

function makeProps(
  overrides: Partial<TrayViewControlsProps> = {},
): TrayViewControlsProps {
  return {
    zoom: 1,
    maxZoom: 2,
    moveMode: false,
    onZoomIn: vi.fn(),
    onZoomOut: vi.fn(),
    onFit: vi.fn(),
    onToggleMove: vi.fn(),
    ...overrides,
  };
}

describe('TrayViewControls', () => {
  it('renders Tray view group, four 44px buttons, and percentage output', () => {
    const { rerender } = render(<TrayViewControls {...makeProps()} />);

    const group = screen.getByRole('group', { name: 'Tray view' });
    expect(group).toBeInTheDocument();

    for (const name of ['Zoom out', 'Zoom in', 'Fit', 'Move']) {
      const btn = screen.getByRole('button', { name });
      expect(btn).toHaveClass('min-h-11', 'min-w-11');
    }

    const output = group.querySelector('output');
    expect(output).not.toBeNull();
    expect(output).toHaveTextContent('100%');

    rerender(<TrayViewControls {...makeProps({ zoom: 1.25 })} />);
    expect(output).toHaveTextContent('125%');
  });

  it('disables Zoom out at 1 and Zoom in at maxZoom, and exposes aria-pressed on Move', () => {
    const { rerender } = render(
      <TrayViewControls {...makeProps({ zoom: 1, moveMode: false })} />,
    );

    expect(screen.getByRole('button', { name: 'Zoom out' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Zoom in' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Move' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );

    rerender(<TrayViewControls {...makeProps({ zoom: 2, moveMode: true })} />);

    expect(screen.getByRole('button', { name: 'Zoom out' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Zoom in' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Move' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('invokes callbacks when enabled buttons are clicked', async () => {
    const user = userEvent.setup();
    const props = makeProps({ zoom: 1.25 });
    render(<TrayViewControls {...props} />);

    await user.click(screen.getByRole('button', { name: 'Zoom in' }));
    await user.click(screen.getByRole('button', { name: 'Zoom out' }));
    await user.click(screen.getByRole('button', { name: 'Fit' }));
    await user.click(screen.getByRole('button', { name: 'Move' }));

    expect(props.onZoomIn).toHaveBeenCalledTimes(1);
    expect(props.onZoomOut).toHaveBeenCalledTimes(1);
    expect(props.onFit).toHaveBeenCalledTimes(1);
    expect(props.onToggleMove).toHaveBeenCalledTimes(1);
  });

  it('moves focus to the opposite zoom button when the pressed zoom button reaches a limit', async () => {
    const user = userEvent.setup();
    const onZoomIn = vi.fn();
    const onZoomOut = vi.fn();

    const { rerender } = render(
      <TrayViewControls {...makeProps({ zoom: 1.95, onZoomIn, onZoomOut })} />,
    );

    const zoomIn = screen.getByRole('button', { name: 'Zoom in' });
    const zoomOut = screen.getByRole('button', { name: 'Zoom out' });

    await user.click(zoomIn);
    expect(onZoomIn).toHaveBeenCalledTimes(1);
    rerender(
      <TrayViewControls {...makeProps({ zoom: 2, onZoomIn, onZoomOut })} />,
    );
    expect(zoomIn).toBeDisabled();
    expect(zoomOut).toHaveFocus();

    rerender(
      <TrayViewControls {...makeProps({ zoom: 1.25, onZoomIn, onZoomOut })} />,
    );
    await user.click(zoomOut);
    expect(onZoomOut).toHaveBeenCalledTimes(1);
    rerender(
      <TrayViewControls {...makeProps({ zoom: 1, onZoomIn, onZoomOut })} />,
    );
    expect(zoomOut).toBeDisabled();
    expect(zoomIn).toHaveFocus();
  });
});
