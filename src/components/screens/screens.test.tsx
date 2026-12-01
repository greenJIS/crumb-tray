import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TIER_IDS } from '../../engine/index.ts';
import { DEFAULT_SETTINGS } from '../../game/settings.ts';
import { emptyStats, recordWin } from '../../game/stats.ts';
import { easyGame } from '../../game/testing.ts';
import { sizeRangeText, TIER_LABELS } from '../../lib/tierLabels.ts';
import { NO_HINT_TEXT } from '../../lib/text.ts';
import { saveGame } from '../../storage/gameStorage.ts';
import { resetGameStoreForTests, useGameStore } from '../../store/gameStore.ts';
import { useSettingsStore } from '../../store/settingsStore.ts';
import { useStatsStore } from '../../store/statsStore.ts';
import { GameScreen } from './GameScreen.tsx';
import { HomeScreen } from './HomeScreen.tsx';

beforeEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
  resetGameStoreForTests();
  useSettingsStore.setState({ settings: { ...DEFAULT_SETTINGS } });
  useStatsStore.setState({ stats: emptyStats() });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('tierLabels', () => {
  it('formats sizeRangeText and labels for every tier', () => {
    expect(sizeRangeText('easy')).toBe('5x5 to 6x6');
    for (const tier of TIER_IDS) {
      expect(TIER_LABELS[tier].length).toBeGreaterThan(0);
    }
  });
});

describe('HomeScreen', () => {
  it('renders tier buttons with size range and stats, and starts the selected tier', async () => {
    const user = userEvent.setup();
    const startSpy = vi.fn(() => Promise.resolve());
    const stats = recordWin(emptyStats(), 'medium', 90_000, false, false);
    useStatsStore.setState({ stats });
    useGameStore.setState({ start: startSpy });

    render(<HomeScreen />);

    expect(
      screen.getByRole('heading', { name: 'Crumb Tray' }),
    ).toBeInTheDocument();

    const mediumBtn = screen.getByRole('button', { name: /medium/i });
    expect(mediumBtn).toHaveTextContent('7x7 to 8x8');
    expect(mediumBtn).toHaveTextContent('1:30');
    expect(mediumBtn).toHaveTextContent(/solved:\s*1/i);

    for (const tier of TIER_IDS) {
      const btn = screen.getByRole('button', {
        name: new RegExp(TIER_LABELS[tier], 'i'),
      });
      expect(btn).toHaveTextContent(sizeRangeText(tier));
      await user.click(btn);
      expect(startSpy).toHaveBeenLastCalledWith(tier);
    }
    expect(startSpy).toHaveBeenCalledTimes(TIER_IDS.length);
  });

  it('shows Continue card with size only when store has a playing game (not from storage)', async () => {
    const user = userEvent.setup();
    const saved = easyGame();
    saveGame(saved);

    const { rerender } = render(<HomeScreen />);
    expect(screen.queryByRole('button', { name: /continue/i })).toBeNull();

    const playing = { ...saved, elapsedMs: 65_000, lives: 2 };
    useGameStore.setState({ game: playing, view: 'home' });
    rerender(<HomeScreen />);

    const continueBtn = screen.getByRole('button', { name: /continue/i });
    const card = continueBtn.closest('section');
    expect(card).not.toBeNull();
    if (card !== null) {
      const { puzzle } = playing;
      expect(
        within(card).getByText(`${puzzle.size}x${puzzle.size}`),
      ).toBeInTheDocument();
      expect(within(card).getByText('1:05')).toBeInTheDocument();
      expect(within(card).getByText(/2\s*of\s*3/i)).toBeInTheDocument();
    }

    await user.click(continueBtn);
    expect(useGameStore.getState().view).toBe('game');

    useGameStore.setState({
      game: { ...playing, status: 'won' },
      view: 'home',
    });
    rerender(<HomeScreen />);
    expect(screen.queryByRole('button', { name: /continue/i })).toBeNull();

    useGameStore.setState({
      game: { ...playing, status: 'failed' },
      view: 'home',
    });
    rerender(<HomeScreen />);
    expect(screen.queryByRole('button', { name: /continue/i })).toBeNull();
  });

  it('shows error text, loading state, and opens SettingsModal', async () => {
    const user = userEvent.setup();
    useGameStore.setState({ error: 'Worker failed', loading: true });

    render(<HomeScreen />);

    expect(screen.getByRole('alert')).toHaveTextContent('Worker failed');
    expect(screen.getByRole('status')).toHaveTextContent(/loading/i);
    expect(screen.getByRole('button', { name: /easy/i })).toBeDisabled();

    const settingsBtn = screen.getByRole('button', { name: /settings/i });
    await user.click(settingsBtn);
    expect(
      screen.getByRole('dialog', { name: /settings/i }),
    ).toBeInTheDocument();

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(settingsBtn).toHaveFocus();
  });
});

describe('GameScreen', () => {
  it('renders header, Hud, HintBar with row/column, and Board conflict cells that clear on next action', async () => {
    const user = userEvent.setup();
    const game = easyGame();
    useGameStore.setState({
      game,
      view: 'game',
      paused: false,
      lastEvent: {
        kind: 'wrong',
        cell: 2,
        conflicts: [{ kind: 'row', cells: [0, 2] }],
      },
      hint: {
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
      },
    });

    render(<GameScreen />);

    expect(screen.getByRole('button', { name: /home/i })).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /settings/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole('grid')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Hint' })).toHaveTextContent(
      /row \d+, column \d+/,
    );

    const cells = screen.getAllByRole('gridcell');
    expect(cells[0]).toHaveAttribute('data-conflict', 'true');
    expect(cells[2]).toHaveAttribute('data-conflict', 'true');
    expect(cells[6]).toHaveAttribute('data-hint', 'true');

    act(() => {
      useSettingsStore.setState({
        settings: { ...DEFAULT_SETTINGS, showConflicts: false },
      });
    });
    expect(screen.getAllByRole('gridcell')[0]).not.toHaveAttribute(
      'data-conflict',
    );

    act(() => {
      useSettingsStore.setState({
        settings: { ...DEFAULT_SETTINGS, showConflicts: true },
      });
    });
    expect(screen.getAllByRole('gridcell')[0]).toHaveAttribute(
      'data-conflict',
      'true',
    );

    await user.click(screen.getByRole('button', { name: /close/i }));
    expect(screen.queryByRole('region', { name: 'Hint' })).toBeNull();

    // Next board action clears lastEvent conflict cells
    const target = cells.findIndex((_, idx) => idx !== 0 && idx !== 2);
    cells[target].focus();
    await user.keyboard(' ');
    expect(screen.getAllByRole('gridcell')[0]).not.toHaveAttribute(
      'data-conflict',
    );
  });

  it('hides Board when paused and resumes on Esc without double toggling', async () => {
    const user = userEvent.setup();
    useGameStore.setState({ game: easyGame(), view: 'game', paused: false });

    render(<GameScreen />);
    expect(screen.getByRole('grid')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /pause/i }));
    expect(useGameStore.getState().paused).toBe(true);
    expect(screen.queryByRole('grid')).toBeNull();
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    await user.keyboard('{Escape}');
    expect(useGameStore.getState().paused).toBe(false);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('grid')).toBeInTheDocument();
  });

  it('pauses when opening Settings from GameScreen, mounts only SettingsModal, and reveals PauseModal on close', async () => {
    const user = userEvent.setup();
    useGameStore.setState({ game: easyGame(), view: 'game', paused: false });

    render(<GameScreen />);

    await user.click(screen.getByRole('button', { name: /settings/i }));
    expect(useGameStore.getState().paused).toBe(true);
    expect(screen.queryByRole('grid')).toBeNull();

    const dialogs = screen.getAllByRole('dialog');
    expect(dialogs).toHaveLength(1);
    expect(dialogs[0]).toHaveAccessibleName('Settings');

    await user.keyboard('{Escape}');
    expect(useGameStore.getState().paused).toBe(true);
    const pauseDialogs = screen.getAllByRole('dialog');
    expect(pauseDialogs).toHaveLength(1);
    expect(pauseDialogs[0]).not.toHaveAccessibleName('Settings');
  });

  it('shows Toast notice when hint fails, resets timer on new notice, clears after 2000 ms, and cleans up on unmount', () => {
    vi.useFakeTimers();
    const clearTimeoutSpy = vi.spyOn(window, 'clearTimeout');
    const game = easyGame();
    useGameStore.setState({
      game,
      view: 'game',
      paused: false,
      requestHint: () => false,
    });

    const { unmount } = render(<GameScreen />);

    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'h' }));
    });
    expect(document.querySelector('[aria-live="polite"]')).toHaveTextContent(
      NO_HINT_TEXT,
    );

    act(() => {
      vi.advanceTimersByTime(1500);
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'h' }));
    });
    expect(document.querySelector('[aria-live="polite"]')).toHaveTextContent(
      NO_HINT_TEXT,
    );

    act(() => {
      vi.advanceTimersByTime(1999);
    });
    expect(document.querySelector('[aria-live="polite"]')).toHaveTextContent(
      NO_HINT_TEXT,
    );

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(document.querySelector('[aria-live="polite"]')).toHaveTextContent(
      '',
    );

    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'h' }));
    });
    const callsBeforeUnmount = clearTimeoutSpy.mock.calls.length;
    unmount();
    expect(clearTimeoutSpy.mock.calls.length).toBeGreaterThan(
      callsBeforeUnmount,
    );
  });

  it('shows WinModal on won and FailModal on failed', () => {
    useGameStore.setState({
      game: { ...easyGame(), status: 'won' },
      view: 'game',
    });
    const { rerender } = render(<GameScreen />);
    expect(
      screen.getByRole('button', { name: /next puzzle/i }),
    ).toBeInTheDocument();

    useGameStore.setState({
      game: { ...easyGame(), lives: 0, status: 'failed' },
      view: 'game',
    });
    rerender(<GameScreen />);
    expect(screen.getByRole('button', { name: /retry/i })).toBeInTheDocument();
  });

  it('navigates home when Home button in header is clicked', async () => {
    const user = userEvent.setup();
    const game = easyGame();
    useGameStore.setState({ game, view: 'game' });

    render(<GameScreen />);
    await user.click(screen.getByRole('button', { name: /home/i }));
    expect(useGameStore.getState().view).toBe('home');
  });
});
