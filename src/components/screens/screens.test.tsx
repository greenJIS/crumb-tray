import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TIER_IDS } from '../../engine/index.ts';
import { DEFAULT_SETTINGS } from '../../game/settings.ts';
import { emptyStats, recordWin } from '../../game/stats.ts';
import { easyGame, solutionCells, wrongCell } from '../../game/testing.ts';
import { hintText, NO_HINT_TEXT } from '../../lib/text.ts';
import { haptics } from '../../lib/haptics.ts';
import { sound } from '../../lib/sound.ts';
import { sizeRangeText, TIER_LABELS } from '../../lib/tierLabels.ts';
import { saveGame } from '../../storage/gameStorage.ts';
import { resetGameStoreForTests, useGameStore } from '../../store/gameStore.ts';
import { useSettingsStore } from '../../store/settingsStore.ts';
import { useStatsStore } from '../../store/statsStore.ts';
import {
  resetTutorialStoreForTests,
  useTutorialStore,
} from '../../store/tutorialStore.ts';
import { setMatchMedia } from '../../test/setup.ts';
import { TUTORIAL_STEPS } from '../../tutorial/steps.ts';
import { REGION_PATTERN } from '../regionStyles.ts';
import { GameScreen } from './GameScreen.tsx';
import { HomeScreen } from './HomeScreen.tsx';
import { TutorialScreen } from './TutorialScreen.tsx';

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

beforeEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
  resetGameStoreForTests();
  resetTutorialStoreForTests();
  useSettingsStore.setState({ settings: { ...DEFAULT_SETTINGS } });
  useStatsStore.setState({ stats: emptyStats() });
});

afterEach(() => {
  vi.useRealTimers();
  window.history.pushState({}, '', '/');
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
  it('renders unlocked tier buttons with size range and stats without Best time, and starts the selected tier', async () => {
    const user = userEvent.setup();
    const startSpy = vi.fn(() => Promise.resolve());
    let stats = recordWin(emptyStats(), 'easy', 50_000, false, false);
    stats = recordWin(stats, 'medium', 90_000, false, false);
    stats.tiers.medium.solved = 2;
    stats.tiers.hard.solved = 3;
    stats.tiers.expert.solved = 4;
    useStatsStore.setState({ stats });
    useGameStore.setState({ start: startSpy });

    render(<HomeScreen onStartTutorial={vi.fn()} />);

    expect(
      screen.getByRole('heading', { name: 'Crumb Tray' }),
    ).toBeInTheDocument();

    const mediumBtn = screen.getByRole('button', { name: /medium/i });
    expect(mediumBtn).toHaveTextContent('7x7 to 8x8');
    expect(mediumBtn).not.toHaveTextContent('1:30');
    expect(mediumBtn).toHaveTextContent(/solved:\s*2/i);
    expect(mediumBtn).toHaveTextContent(/streak:\s*1/i);

    for (const tier of TIER_IDS) {
      const btn = screen.getByRole('button', {
        name: new RegExp(TIER_LABELS[tier], 'i'),
      });
      expect(btn).toBeEnabled();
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

    const { rerender } = render(<HomeScreen onStartTutorial={vi.fn()} />);
    expect(screen.queryByRole('button', { name: /continue/i })).toBeNull();

    const playing = { ...saved, elapsedMs: 65_000, lives: 2 };
    useGameStore.setState({ game: playing, view: 'home' });
    rerender(<HomeScreen onStartTutorial={vi.fn()} />);

    const continueBtn = screen.getByRole('button', { name: /continue/i });
    const card = continueBtn.closest('section');
    expect(card).not.toBeNull();
    if (card !== null) {
      expect(card).toHaveClass('bg-tray-card');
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
    rerender(<HomeScreen onStartTutorial={vi.fn()} />);
    expect(screen.queryByRole('button', { name: /continue/i })).toBeNull();

    useGameStore.setState({
      game: { ...playing, status: 'failed' },
      view: 'home',
    });
    rerender(<HomeScreen onStartTutorial={vi.fn()} />);
    expect(screen.queryByRole('button', { name: /continue/i })).toBeNull();
  });

  it('shows error text, loading state, and opens SettingsModal', async () => {
    const user = userEvent.setup();
    useGameStore.setState({ error: 'Worker failed', loading: true });

    render(<HomeScreen onStartTutorial={vi.fn()} />);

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

  it('shows the tutorial offer card when unseen and idle, hides on Not now, and calls onStartTutorial on Start without marking seen', async () => {
    const user = userEvent.setup();
    const onStartTutorial = vi.fn();

    render(<HomeScreen onStartTutorial={onStartTutorial} />);

    const startBtn = screen.getByRole('button', { name: /^start$/i });
    const notNowBtn = screen.getByRole('button', { name: /not now/i });
    const offerCard = startBtn.closest('section');
    expect(offerCard).not.toBeNull();
    if (offerCard !== null) {
      expect(offerCard).toHaveClass('bg-tray-card');
      expect(within(offerCard).getByRole('heading')).toBeInTheDocument();
      expect(
        within(offerCard).getByRole('button', { name: /not now/i }),
      ).toBeInTheDocument();
    }

    await user.click(startBtn);
    expect(onStartTutorial).toHaveBeenCalledTimes(1);
    expect(useTutorialStore.getState().seen).toBe(false);
    expect(
      screen.getByRole('button', { name: /^start$/i }),
    ).toBeInTheDocument();

    await user.click(notNowBtn);
    expect(useTutorialStore.getState().seen).toBe(true);
    expect(screen.queryByRole('button', { name: /^start$/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /not now/i })).toBeNull();
  });

  it('hides the tutorial offer card when a playing game exists or when seen is true, and shows it for finished games', () => {
    const playing = easyGame();
    useGameStore.setState({ game: playing, view: 'home' });

    const { rerender } = render(<HomeScreen onStartTutorial={vi.fn()} />);
    expect(screen.queryByRole('button', { name: /^start$/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /not now/i })).toBeNull();

    useGameStore.setState({
      game: { ...playing, status: 'won' },
      view: 'home',
    });
    rerender(<HomeScreen onStartTutorial={vi.fn()} />);
    expect(
      screen.getByRole('button', { name: /^start$/i }),
    ).toBeInTheDocument();

    useTutorialStore.getState().markSeen();
    rerender(<HomeScreen onStartTutorial={vi.fn()} />);
    expect(screen.queryByRole('button', { name: /^start$/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /not now/i })).toBeNull();
  });

  it('closes Settings and calls onStartTutorial when Replay tutorial is clicked', async () => {
    const user = userEvent.setup();
    const onStartTutorial = vi.fn();

    render(<HomeScreen onStartTutorial={onStartTutorial} />);

    await user.click(screen.getByRole('button', { name: /settings/i }));
    await user.click(screen.getByRole('button', { name: /replay tutorial/i }));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(onStartTutorial).toHaveBeenCalledTimes(1);
  });

  it('centers the Bento display stage, renders 5 tiers in a single column, and opens tutorial via How to Play', async () => {
    const user = userEvent.setup();
    const onStartTutorial = vi.fn();

    const { container } = render(
      <HomeScreen onStartTutorial={onStartTutorial} />,
    );

    const main = container.querySelector('main');
    expect(main).toHaveClass(
      'flex',
      'min-h-dvh',
      'flex-col',
      'bg-cookie-wallpaper',
    );

    const tiersSection = screen.getByRole('region', {
      name: /difficulty tiers/i,
    });
    expect(tiersSection).toHaveClass('flex', 'flex-col');
    expect(within(tiersSection).getAllByRole('button')).toHaveLength(
      TIER_IDS.length,
    );

    await user.click(screen.getByRole('button', { name: /how to play/i }));
    expect(onStartTutorial).toHaveBeenCalledTimes(1);
  });

  it('locks higher tiers with win progress requirements without Recommended badges', () => {
    const { rerender } = render(<HomeScreen onStartTutorial={vi.fn()} />);

    const easyBtn = screen.getByRole('button', { name: /easy/i });
    const mediumBtn = screen.getByRole('button', { name: /medium/i });
    const hardBtn = screen.getByRole('button', { name: /hard/i });
    const expertBtn = screen.getByRole('button', { name: /expert/i });
    const masterBtn = screen.getByRole('button', { name: /master/i });

    expect(easyBtn).toBeEnabled();
    expect(screen.queryByText(/recommended/i)).toBeNull();
    expect(easyBtn).toHaveAttribute(
      'aria-label',
      expect.stringMatching(/difficulty 1 of 5/i),
    );

    expect(mediumBtn).toBeDisabled();
    expect(mediumBtn).toHaveTextContent(/0\/1 easy/i);
    expect(hardBtn).toBeDisabled();
    expect(hardBtn).toHaveTextContent(/0\/2 medium/i);
    expect(expertBtn).toBeDisabled();
    expect(expertBtn).toHaveTextContent(/0\/3 hard/i);
    expect(masterBtn).toBeDisabled();
    expect(masterBtn).toHaveTextContent(/0\/4 expert/i);

    act(() => {
      useStatsStore.setState({
        stats: recordWin(emptyStats(), 'easy', 20_000, false, false),
      });
    });
    rerender(<HomeScreen onStartTutorial={vi.fn()} />);

    expect(screen.queryByText(/recommended/i)).toBeNull();
    expect(mediumBtn).toBeEnabled();
    expect(hardBtn).toBeDisabled();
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
    const origRequestHint = useGameStore.getState().requestHint;
    useGameStore.setState({
      game,
      view: 'game',
      paused: false,
      requestHint: () => false,
    });

    try {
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
    } finally {
      useGameStore.setState({ requestHint: origRequestHint });
    }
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

  it('renders Two-Mode Stage layout, cookie progress counter, and >=44px action buttons without 3D or zoom', () => {
    const game = easyGame();
    useGameStore.setState({ game, view: 'game', paused: false });

    const { container } = render(<GameScreen />);

    expect(screen.queryByRole('group', { name: 'Tray view' })).toBeNull();
    expect(screen.queryByTestId('scene')).toBeNull();
    expect(container.querySelector('main')).toHaveClass(
      'min-h-dvh',
      'bg-cafe-gingham',
    );

    expect(
      screen.getByText(new RegExp(`0\\s*/\\s*${game.puzzle.size}`)),
    ).toBeInTheDocument();
    const levelPill = screen.getByText(
      `${TIER_LABELS[game.tier]} · #${game.level + 1}`,
    );
    expect(levelPill).toBeInTheDocument();

    const homeBtn = screen.getByRole('button', { name: /home/i });
    const pauseBtn = screen.getByRole('button', { name: /pause/i });
    const settingsBtn = screen.getByRole('button', { name: /settings/i });
    const undoBtn = screen.getByRole('button', { name: /undo/i });
    const hintBtn = screen.getByRole('button', { name: /hint/i });
    const grid = screen.getByRole('grid');

    expect(homeBtn.parentElement).toHaveClass('flex-wrap');
    expect(homeBtn.parentElement).toContainElement(levelPill);
    expect(levelPill.parentElement).toHaveClass('order-last');

    // Portrait reading/tab order: TopBar & Status precede Grid; Dock follows Grid.
    expect(
      homeBtn.compareDocumentPosition(grid) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      settingsBtn.compareDocumentPosition(grid) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      grid.compareDocumentPosition(undoBtn) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();

    for (const btn of [homeBtn, pauseBtn, settingsBtn, undoBtn, hintBtn]) {
      expect(btn).toHaveClass('min-h-11', 'min-w-11');
    }

    for (const radio of screen.getAllByRole('radio')) {
      expect(radio).toHaveClass('min-h-11', 'min-w-11');
    }
  });

  it('shows WinModal immediately when solving the final cell without any 3D delay timer', () => {
    vi.useFakeTimers();
    const game = easyGame();
    useGameStore.setState({ game, view: 'game', paused: false });

    render(<GameScreen />);

    const cells = screen.getAllByRole('gridcell');
    for (const cellIdx of solutionCells(game.puzzle)) {
      fireEvent.keyDown(cells[cellIdx], { key: 'Enter' });
    }

    expect(useGameStore.getState().game?.status).toBe('won');
    expect(
      screen.getByRole('heading', { name: 'Puzzle Complete!' }),
    ).toBeInTheDocument();
  });

  it('shows FailModal immediately on last life lost', () => {
    const game = { ...easyGame(), lives: 1 };
    useGameStore.setState({ game, view: 'game', paused: false });

    render(<GameScreen />);

    const cells = screen.getAllByRole('gridcell');
    fireEvent.keyDown(cells[wrongCell(game.puzzle, 0)], { key: 'Enter' });

    expect(useGameStore.getState().game?.status).toBe('failed');
    expect(
      screen.getByRole('heading', { name: 'Out of Lives' }),
    ).toBeInTheDocument();
  });

  it('announces cookie, crumb, wrong cookie, and repeated hints in a polite sr-only live region', () => {
    const game = easyGame();
    const sol = solutionCells(game.puzzle);
    const bad = wrongCell(game.puzzle, 0);
    const rowCol = (cell: number) =>
      `row ${Math.floor(cell / game.puzzle.size) + 1}, column ${(cell % game.puzzle.size) + 1}`;

    useGameStore.setState({ game, view: 'game', paused: false });
    render(<GameScreen />);

    const region = screen
      .getAllByRole('status')
      .find((el) => el.querySelector('span') !== null);
    expect(region).toBeDefined();
    if (region === undefined) return;

    expect(region).toHaveAttribute('role', 'status');
    expect(region).toHaveAttribute('aria-live', 'polite');
    expect(region).toHaveClass('sr-only');
    expect(region).toHaveTextContent('');

    act(() => {
      useGameStore.getState().cookieAt(sol[0]);
    });
    expect(region).toHaveTextContent(`Cookie placed, ${rowCol(sol[0])}.`);

    act(() => {
      useGameStore.getState().crumbAt(sol[1]);
    });
    expect(region).toHaveTextContent(`Crumb added, ${rowCol(sol[1])}.`);

    act(() => {
      useGameStore.getState().cookieAt(bad);
    });
    expect(region).toHaveTextContent(
      `Wrong cookie, ${rowCol(bad)}. 2 lives left.`,
    );

    const spanBeforeHint = region.querySelector('span');
    act(() => {
      expect(useGameStore.getState().requestHint()).toBe(true);
    });
    const currentHint = useGameStore.getState().hint;
    expect(currentHint).not.toBeNull();
    if (currentHint === null) return;
    const expectedHint = `Hint: ${hintText(currentHint, game.puzzle.size)}`;
    expect(region).toHaveTextContent(expectedHint);
    const spanAfterFirstHint = region.querySelector('span');
    expect(spanAfterFirstHint).not.toBe(spanBeforeHint);

    act(() => {
      expect(useGameStore.getState().requestHint()).toBe(true);
    });
    expect(region).toHaveTextContent(expectedHint);
    const spanAfterSecondHint = region.querySelector('span');
    expect(spanAfterSecondHint).not.toBeNull();
    expect(spanAfterSecondHint).not.toBe(spanAfterFirstHint);
  });

  it('passes colourblindPatterns to Board and updates when setting toggles', () => {
    useGameStore.setState({ game: easyGame(), view: 'game', paused: false });
    const { container } = render(<GameScreen />);

    const emptyCell = container.querySelector('[data-state="empty"]');
    expect(emptyCell).not.toBeNull();
    if (emptyCell === null) return;

    const region = Number(emptyCell.getAttribute('data-region'));
    expect(emptyCell.className).not.toMatch(/pattern-/);

    act(() => {
      useSettingsStore.setState({
        settings: { ...DEFAULT_SETTINGS, colourblindPatterns: true },
      });
    });
    expect(emptyCell).toHaveClass(...REGION_PATTERN[region].split(' '));

    act(() => {
      useSettingsStore.setState({
        settings: { ...DEFAULT_SETTINGS, colourblindPatterns: false },
      });
    });
    expect(emptyCell.className).not.toMatch(/pattern-/);
  });

  it('plays sound and triggers haptics on GameScreen moves while respecting settings and ignoring ticks', () => {
    const playSpy = vi.spyOn(sound, 'play').mockImplementation(() => {});
    const hapticSpy = vi.spyOn(haptics, 'tap').mockImplementation(() => {});
    const game = easyGame();
    const sol = solutionCells(game.puzzle);

    useGameStore.setState({ game, view: 'game', paused: false });
    render(<GameScreen />);
    expect(playSpy).not.toHaveBeenCalled();
    expect(hapticSpy).not.toHaveBeenCalled();

    act(() => {
      useGameStore.getState().cookieAt(sol[0]);
    });
    expect(playSpy).toHaveBeenLastCalledWith('cookie', {
      sound: true,
      volume: 60,
    });
    expect(hapticSpy).toHaveBeenLastCalledWith('cookie', true);

    act(() => {
      useGameStore.getState().tick(500);
    });
    expect(playSpy).toHaveBeenCalledTimes(1);
    expect(hapticSpy).toHaveBeenCalledTimes(1);

    act(() => {
      useSettingsStore.setState({
        settings: {
          ...DEFAULT_SETTINGS,
          sound: false,
          volume: 20,
          vibration: false,
        },
      });
    });
    expect(playSpy).toHaveBeenCalledTimes(1);
    expect(hapticSpy).toHaveBeenCalledTimes(1);

    act(() => {
      useGameStore.getState().crumbAt(sol[1]);
    });
    expect(playSpy).toHaveBeenLastCalledWith('crumb', {
      sound: false,
      volume: 20,
    });
    expect(hapticSpy).toHaveBeenLastCalledWith('crumb', false);
  });

  it('updates meta[name="color-scheme"] when theme setting changes', () => {
    setMatchMedia(false);
    useGameStore.setState({ game: easyGame(), view: 'game' });
    render(<GameScreen />);

    expect(document.querySelector('meta[name="color-scheme"]')).toHaveAttribute(
      'content',
      'light',
    );

    act(() => {
      useSettingsStore.setState({
        settings: { ...DEFAULT_SETTINGS, theme: 'dark' },
      });
    });
    expect(document.querySelector('meta[name="color-scheme"]')).toHaveAttribute(
      'content',
      'dark',
    );

    act(() => {
      useSettingsStore.setState({
        settings: { ...DEFAULT_SETTINGS, theme: 'light' },
      });
    });
    expect(document.querySelector('meta[name="color-scheme"]')).toHaveAttribute(
      'content',
      'light',
    );
  });

  it('keeps PauseModal mounted in exiting animation state briefly on resume before unmounting', () => {
    vi.useFakeTimers();
    try {
      useGameStore.setState({ game: easyGame(), view: 'game', paused: true });

      render(<GameScreen />);
      const dialog = screen.getByRole('dialog', { name: /paused/i });
      const backdrop = dialog.parentElement as HTMLElement;
      expect(backdrop).toHaveAttribute('data-open', 'true');

      fireEvent.click(screen.getByRole('button', { name: /resume/i }));
      expect(useGameStore.getState().paused).toBe(false);
      expect(screen.queryByRole('dialog')).toBeNull();
      expect(backdrop).toBeInTheDocument();
      expect(backdrop).toHaveAttribute('data-open', 'false');
      expect(backdrop).toHaveAttribute('aria-hidden', 'true');

      act(() => {
        vi.advanceTimersByTime(180);
      });
      expect(backdrop).not.toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it('opens Hint as a floating bubble above HudDock without changing stage width or layout flow', () => {
    vi.useFakeTimers();
    try {
      const game = easyGame();
      useGameStore.setState({ game, view: 'game', paused: false, hint: null });

      const { container } = render(<GameScreen />);
      const stage = screen
        .getByRole('grid')
        .closest('.mx-auto.flex') as HTMLElement;
      const stageClassBefore = stage.className;
      expect(screen.queryByRole('region', { name: 'Hint' })).toBeNull();

      act(() => {
        useGameStore.setState({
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
      });

      expect(stage.className).toBe(stageClassBefore);
      const hintRegion = screen.getByRole('region', { name: 'Hint' });
      const dockWrapper = screen
        .getByRole('button', { name: /hint \(3\)/i })
        .closest('.relative') as HTMLElement;
      expect(dockWrapper).not.toBeNull();
      expect(dockWrapper).toContainElement(hintRegion);
      expect(hintRegion.parentElement).toHaveClass('absolute', 'bottom-full');
      expect(hintRegion).toHaveAttribute('data-open', 'true');

      fireEvent.click(
        within(hintRegion).getByRole('button', { name: /close/i }),
      );
      expect(screen.queryByRole('region', { name: 'Hint' })).toBeNull();
      expect(hintRegion).toHaveAttribute('data-open', 'false');
      expect(hintRegion).toHaveAttribute('aria-hidden', 'true');

      act(() => {
        vi.advanceTimersByTime(180);
      });
      expect(container.contains(hintRegion)).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it('bars hints when hintsLeft is 0 and shows a message in the Hint tooltip without highlighting board cells', async () => {
    const user = userEvent.setup();
    useGameStore.setState({
      game: easyGame(0),
      view: 'game',
      paused: false,
      hint: null,
    });

    render(<GameScreen />);

    await user.click(screen.getByRole('button', { name: /hint \(0\)/i }));
    expect(useGameStore.getState().hint).toBeNull();
    for (const cell of screen.getAllByRole('gridcell')) {
      expect(cell).not.toHaveAttribute('data-hint');
    }

    const bubble = screen.getByRole('region', { name: 'Hint' });
    expect(bubble).toHaveTextContent(/no hints left/i);
    expect(within(bubble).queryByRole('button', { name: /apply/i })).toBeNull();

    await user.click(within(bubble).getByRole('button', { name: /close/i }));
    expect(screen.queryByRole('region', { name: 'Hint' })).toBeNull();

    await user.keyboard('h');
    expect(useGameStore.getState().hint).toBeNull();
    expect(screen.getByRole('region', { name: 'Hint' })).toHaveTextContent(
      /no hints left/i,
    );

    // Esc dismisses empty-hints bubble without pausing
    await user.keyboard('{Escape}');
    expect(useGameStore.getState().paused).toBe(false);
    expect(screen.queryByRole('region', { name: 'Hint' })).toBeNull();
  });

  it('supports M mode toggle, A apply hint, Escape hint-first close, P pause, and dynamic footer legend', async () => {
    const user = userEvent.setup();
    useGameStore.setState({
      game: easyGame(3),
      view: 'game',
      paused: false,
      hint: null,
      actionMode: 'crumb',
    });

    render(<GameScreen />);

    const cookieRadio = screen.getByRole('radio', { name: /cookie/i });
    const crumbRadio = screen.getByRole('radio', { name: /crumb/i });
    expect(crumbRadio).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByText('Pause', { selector: 'span' })).toBeInTheDocument();

    await user.keyboard('m');
    expect(cookieRadio).toHaveAttribute('aria-checked', 'true');

    await user.keyboard('h');
    const hintRegion = screen.getByRole('region', { name: 'Hint' });
    expect(hintRegion).toBeInTheDocument();
    expect(screen.getByText('Close hint')).toBeInTheDocument();

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('region', { name: 'Hint' })).toBeNull();
    expect(useGameStore.getState().paused).toBe(false);

    // Open step hint and press A to apply
    await user.keyboard('h');
    const openedHint = useGameStore.getState().hint;
    expect(openedHint).not.toBeNull();
    if (openedHint?.kind === 'step') {
      expect(
        screen.getByText('Apply', { selector: 'span' }),
      ).toBeInTheDocument();
      await user.keyboard('a');
      expect(useGameStore.getState().hint).toBeNull();
      expect(useGameStore.getState().game?.hintsLeft).toBe(2);
    } else {
      await user.keyboard('{Escape}');
    }

    await user.keyboard('p');
    expect(useGameStore.getState().paused).toBe(true);
    expect(screen.getByRole('dialog', { name: /paused/i })).toBeInTheDocument();
  });
});

describe('TutorialScreen', () => {
  it('shows step 1 in a status bubble, renders Board in full mode with cell 8 hinted, handles tap vs double-tap, and preserves grid focus', () => {
    vi.useFakeTimers();
    render(<TutorialScreen onExit={vi.fn()} />);

    const bubble = screen.getByRole('status');
    expect(bubble).toHaveClass('bg-tray-card');
    expect(bubble).not.toHaveClass('bg-accent/15');
    expect(bubble).toHaveTextContent(TUTORIAL_STEPS[0].text);

    const grid = screen.getByRole('grid');
    expect(grid.style.transform).toBe('');
    const cells = screen.getAllByRole('gridcell');
    expect(cells).toHaveLength(16);
    expect(cells[8]).toHaveAttribute('data-hint', 'true');
    expect(cells[8]).toHaveClass('ring-focus');
    expect(cells[8]).toHaveAttribute('data-state', 'empty');

    const initialLabel = cells[8].getAttribute('aria-label');

    // Single tap on cell 8 -> wrong gesture, cell stays empty
    cells[8].focus();
    fireEvent.pointerDown(cells[8], { pointerId: 1, button: 0 });
    fireEvent.pointerUp(window, { pointerId: 1, button: 0 });
    act(() => {
      vi.advanceTimersByTime(300);
    });

    expect(bubble).toHaveTextContent(TUTORIAL_STEPS[0].wrongGesture);
    expect(cells[8]).toHaveAttribute('data-state', 'empty');
    expect(cells[8]).toHaveAttribute('aria-label', initialLabel);

    // Double-tap on cell 8 -> places cookie, advances to step 2
    fireEvent.pointerDown(cells[8], { pointerId: 1, button: 0 });
    fireEvent.pointerUp(window, { pointerId: 1, button: 0 });
    fireEvent.pointerDown(cells[8], { pointerId: 1, button: 0 });
    fireEvent.pointerUp(window, { pointerId: 1, button: 0 });

    expect(cells[8]).toHaveAttribute('data-state', 'cookie');
    expect(cells[8].getAttribute('aria-label')).not.toBe(initialLabel);
    expect(cells[8]).toHaveAccessibleName(/cookie/i);
    expect(bubble).toHaveTextContent(TUTORIAL_STEPS[1].text);
    expect(document.activeElement).toBe(cells[8]);
    expect(document.activeElement).not.toBe(bubble);
  });

  it('hides Done until step 7, clears hintCells at step 7, and Done marks seen and calls onExit', async () => {
    const user = userEvent.setup();
    const onExit = vi.fn();
    render(<TutorialScreen onExit={onExit} />);

    const bubble = screen.getByRole('status');

    for (const step of TUTORIAL_STEPS) {
      if (step.allow === null) break;
      expect(screen.queryByRole('button', { name: /done/i })).toBeNull();
      const cells = screen.getAllByRole('gridcell');
      cells[step.allow.cell].focus();
      await user.keyboard(step.allow.action === 'cookie' ? '{Enter}' : ' ');
      expect(document.activeElement).toBe(cells[step.allow.cell]);
      expect(document.activeElement).not.toBe(bubble);
    }

    expect(bubble).toHaveTextContent(TUTORIAL_STEPS[6].text);
    for (const cell of screen.getAllByRole('gridcell')) {
      expect(cell).not.toHaveAttribute('data-hint');
    }

    const doneBtn = screen.getByRole('button', { name: /done/i });
    await user.click(doneBtn);
    expect(useTutorialStore.getState().seen).toBe(true);
    expect(onExit).toHaveBeenCalledTimes(1);
  });

  it('Skip marks seen and calls onExit', async () => {
    const user = userEvent.setup();
    const onExit = vi.fn();
    const { container } = render(<TutorialScreen onExit={onExit} />);

    expect(container.querySelector('main')).toHaveClass('bg-cafe-gingham');
    const skipBtn = screen.getByRole('button', { name: /skip/i });
    expect(skipBtn).toHaveClass('bg-tray-pill');
    await user.click(skipBtn);
    expect(useTutorialStore.getState().seen).toBe(true);
    expect(onExit).toHaveBeenCalledTimes(1);
  });

  it('Escape calls onExit and leaves seen false', async () => {
    const user = userEvent.setup();
    const onExit = vi.fn();
    render(<TutorialScreen onExit={onExit} />);

    await user.keyboard('{Escape}');
    expect(onExit).toHaveBeenCalledTimes(1);
    expect(useTutorialStore.getState().seen).toBe(false);
  });

  it('hides region patterns by default and shows them when colourblindPatterns is true', () => {
    const { container } = render(<TutorialScreen onExit={vi.fn()} />);

    const emptyCell = container.querySelector('[data-state="empty"]');
    expect(emptyCell).not.toBeNull();
    if (emptyCell === null) return;

    const region = Number(emptyCell.getAttribute('data-region'));
    expect(emptyCell.className).not.toMatch(/pattern-/);

    act(() => {
      useSettingsStore.setState({
        settings: { ...DEFAULT_SETTINGS, colourblindPatterns: true },
      });
    });
    expect(emptyCell).toHaveClass(...REGION_PATTERN[region].split(' '));
    expect(screen.queryByRole('group', { name: 'Tray view' })).toBeNull();
  });

  it('plays sound and triggers haptics on TutorialScreen moves while respecting settings', async () => {
    const user = userEvent.setup();
    const playSpy = vi.spyOn(sound, 'play').mockImplementation(() => {});
    const hapticSpy = vi.spyOn(haptics, 'tap').mockImplementation(() => {});

    render(<TutorialScreen onExit={vi.fn()} />);
    expect(playSpy).not.toHaveBeenCalled();
    expect(hapticSpy).not.toHaveBeenCalled();

    const step1Cell = TUTORIAL_STEPS[0].allow?.cell ?? 8;
    const cells = screen.getAllByRole('gridcell');
    cells[step1Cell].focus();
    await user.keyboard('{Enter}');

    expect(playSpy).toHaveBeenLastCalledWith('cookie', {
      sound: true,
      volume: 60,
    });
    expect(hapticSpy).toHaveBeenLastCalledWith('cookie', true);

    act(() => {
      useSettingsStore.setState({
        settings: {
          ...DEFAULT_SETTINGS,
          sound: true,
          volume: 40,
          vibration: false,
        },
      });
    });

    const step2Cell = TUTORIAL_STEPS[1].allow?.cell ?? 0;
    const nextCells = screen.getAllByRole('gridcell');
    nextCells[step2Cell].focus();
    await user.keyboard(' ');

    expect(playSpy).toHaveBeenLastCalledWith('crumb', {
      sound: true,
      volume: 40,
    });
    expect(hapticSpy).toHaveBeenLastCalledWith('crumb', false);
  });
});
