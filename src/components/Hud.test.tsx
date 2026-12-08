import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Hint } from '../game/hints.ts';
import { DEFAULT_SETTINGS } from '../game/settings.ts';
import { easyGame } from '../game/testing.ts';
import { START_LIVES } from '../game/types.ts';
import { hintText, NO_HINTS_LEFT_TEXT, NO_HINT_TEXT } from '../lib/text.ts';
import { resetGameStoreForTests, useGameStore } from '../store/gameStore.ts';
import { useSettingsStore } from '../store/settingsStore.ts';
import { ActionToggle } from './ActionToggle.tsx';
import { Hearts } from './Hearts.tsx';
import { HintBar } from './HintBar.tsx';
import { Hud } from './Hud.tsx';
import { Timer } from './Timer.tsx';
import { Toast } from './Toast.tsx';

beforeEach(() => {
  localStorage.clear();
  resetGameStoreForTests();
  useSettingsStore.setState({ settings: { ...DEFAULT_SETTINGS } });
});

describe('Hearts', () => {
  it.each([
    { lives: 3, max: 3 },
    { lives: 2, max: 3 },
    { lives: 0, max: 3 },
  ])(
    'renders $lives of $max lives with matching filled hearts',
    ({ lives, max }) => {
      render(<Hearts lives={lives} max={max} />);

      const group = screen.getByLabelText(`Lives: ${lives} of ${max}`);
      expect(group).toBeInTheDocument();

      const allHearts = group.querySelectorAll('[data-filled]');
      const filledHearts = group.querySelectorAll('[data-filled="true"]');
      expect(allHearts).toHaveLength(max);
      expect(filledHearts).toHaveLength(lives);
    },
  );
});

describe('Timer', () => {
  it.each([
    { ms: 0, expected: '0:00' },
    { ms: 65_000, expected: '1:05' },
    { ms: 754_000, expected: '12:34' },
  ])('formats $ms ms as $expected', ({ ms, expected }) => {
    render(<Timer ms={ms} />);
    expect(screen.getByText(expected)).toBeInTheDocument();
  });
});

describe('ActionToggle', () => {
  it('marks the active mode with aria-checked and calls onChange', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    const { rerender } = render(
      <ActionToggle mode="crumb" onChange={onChange} />,
    );

    const group = screen.getByRole('radiogroup');
    const radios = within(group).getAllByRole('radio');
    expect(radios).toHaveLength(2);

    const crumbRadio = within(group).getByRole('radio', { name: /crumb/i });
    const cookieRadio = within(group).getByRole('radio', { name: /cookie/i });

    expect(crumbRadio).toHaveAttribute('aria-checked', 'true');
    expect(cookieRadio).toHaveAttribute('aria-checked', 'false');
    const thumb = group.querySelector(
      '[data-pill-thumb="true"]',
    ) as HTMLElement;
    expect(thumb).toHaveClass('pill-thumb');
    expect(thumb.style.getPropertyValue('--pill-index')).toBe('0');

    await user.click(cookieRadio);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith('cookie');

    rerender(<ActionToggle mode="cookie" onChange={onChange} />);
    expect(crumbRadio).toHaveAttribute('aria-checked', 'false');
    expect(cookieRadio).toHaveAttribute('aria-checked', 'true');
    expect(thumb.style.getPropertyValue('--pill-index')).toBe('1');
  });
});

describe('HintBar', () => {
  const stepHint: Hint = {
    kind: 'step',
    step: {
      level: 1,
      technique: 'single-in-region',
      place: 6,
      eliminate: [],
      regions: [0],
      lines: [],
    },
    cells: [6],
  };

  const regionHint: Hint = {
    kind: 'region',
    region: 1,
    cells: [0, 1],
  };

  it('shows hint text (with optional size), enables Apply when applicable, and calls handlers', async () => {
    const user = userEvent.setup();
    const onApply = vi.fn();
    const onClose = vi.fn();

    render(
      <HintBar
        hint={stepHint}
        hintsLeft={2}
        size={5}
        onApply={onApply}
        onClose={onClose}
      />,
    );

    expect(screen.getByText(hintText(stepHint, 5))).toBeInTheDocument();

    const applyButton = screen.getByRole('button', { name: /apply/i });
    const closeButton = screen.getByRole('button', { name: /close/i });
    expect(applyButton).toBeEnabled();

    await user.click(applyButton);
    expect(onApply).toHaveBeenCalledTimes(1);

    await user.click(closeButton);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('disables Apply when hintsLeft is 0', () => {
    render(
      <HintBar
        hint={stepHint}
        hintsLeft={0}
        onApply={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    expect(screen.getByText(hintText(stepHint))).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /apply/i })).toBeDisabled();
  });

  it('disables Apply for a region hint even with hints left', () => {
    render(
      <HintBar
        hint={regionHint}
        hintsLeft={3}
        onApply={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    expect(screen.getByText(hintText(regionHint))).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /apply/i })).toBeDisabled();
  });
});

describe('Toast', () => {
  it('keeps an aria-live="polite" element mounted when message is null and updates when non-null', () => {
    const { rerender } = render(<Toast message={null} />);

    const region = document.querySelector('[aria-live="polite"]');
    expect(region).not.toBeNull();
    expect(region).toHaveTextContent('');

    rerender(<Toast message={NO_HINT_TEXT} />);
    expect(region).toHaveTextContent(NO_HINT_TEXT);
  });
});

describe('Hud', () => {
  it('renders tier name, Hearts, Timer (respecting showTimer), ActionToggle, Pause, and does not render HintBar', () => {
    const game = { ...easyGame(), elapsedMs: 65_000 };
    useGameStore.setState({ game, view: 'game' });

    const { rerender } = render(<Hud onNotice={vi.fn()} />);

    expect(screen.getByText(/easy/i)).toBeInTheDocument();
    expect(
      screen.getByLabelText(`Lives: ${START_LIVES} of ${START_LIVES}`),
    ).toBeInTheDocument();
    expect(screen.queryByText('1:05')).toBeNull();
    expect(screen.getByRole('radiogroup')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /pause/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /apply/i })).toBeNull();

    useSettingsStore.setState({
      settings: { ...DEFAULT_SETTINGS, showTimer: true },
    });
    rerender(<Hud onNotice={vi.fn()} />);
    expect(screen.getByText('1:05')).toBeInTheDocument();
  });

  it('disables undo with empty history and enables it after a move', async () => {
    const user = userEvent.setup();
    const game = easyGame();
    useGameStore.setState({ game, view: 'game' });

    render(<Hud onNotice={vi.fn()} />);

    const undoButton = screen.getByRole('button', { name: /undo/i });
    expect(undoButton).toBeDisabled();

    act(() => {
      useGameStore.getState().crumbAt(0);
    });
    expect(undoButton).toBeEnabled();

    await user.click(undoButton);
    expect(useGameStore.getState().game?.cells[0]).toBe('empty');
    expect(undoButton).toBeDisabled();
  });

  it('shows hints count, stays enabled at 0 hints, notifies no-hints-left without setting a hint, and calls onNotice when requestHint returns false', async () => {
    const user = userEvent.setup();
    const onNotice = vi.fn();
    const game = easyGame(0);
    useGameStore.setState({ game, view: 'game' });

    render(<Hud onNotice={onNotice} />);

    const hintButton = screen.getByRole('button', { name: /hint/i });
    expect(hintButton).toHaveTextContent('0');
    expect(hintButton).toBeEnabled();

    await user.click(hintButton);
    expect(useGameStore.getState().hint).toBeNull();
    expect(onNotice).toHaveBeenCalledWith(NO_HINTS_LEFT_TEXT);

    onNotice.mockClear();
    useGameStore.setState({ game: easyGame(2), view: 'game' });
    const originalRequestHint = useGameStore.getState().requestHint;
    const requestHintMock = vi.fn(() => false);
    act(() => {
      useGameStore.setState({ requestHint: requestHintMock });
    });

    await user.click(hintButton);
    expect(requestHintMock).toHaveBeenCalledTimes(1);
    expect(onNotice).toHaveBeenCalledWith(NO_HINT_TEXT);
    act(() => {
      useGameStore.setState({ requestHint: originalRequestHint });
    });
  });

  it('updates action mode and toggles pause from buttons', async () => {
    const user = userEvent.setup();
    const game = easyGame();
    useGameStore.setState({ game, view: 'game', actionMode: 'crumb' });

    render(<Hud onNotice={vi.fn()} />);

    await user.click(screen.getByRole('radio', { name: /cookie/i }));
    expect(useGameStore.getState().actionMode).toBe('cookie');

    await user.click(screen.getByRole('button', { name: /pause/i }));
    expect(useGameStore.getState().paused).toBe(true);
  });
});
