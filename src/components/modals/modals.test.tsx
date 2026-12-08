import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type GeneratedPuzzle, generatePuzzle } from '../../engine/index.ts';
import { DEFAULT_SETTINGS } from '../../game/settings.ts';
import { setMatchMedia } from '../../test/setup.ts';
import { emptyStats, recordWin } from '../../game/stats.ts';
import { easyGame } from '../../game/testing.ts';
import { START_LIVES } from '../../game/types.ts';
import { loadSettings } from '../../storage/settingsStorage.ts';
import { loadStats } from '../../storage/statsStorage.ts';
import {
  type EngineClient,
  getEngineClient,
  setEngineClient,
} from '../../store/engineClient.ts';
import { resetGameStoreForTests, useGameStore } from '../../store/gameStore.ts';
import { useSettingsStore } from '../../store/settingsStore.ts';
import { useStatsStore } from '../../store/statsStore.ts';
import { Modal } from '../Modal.tsx';
import { FailModal } from './FailModal.tsx';
import { PauseModal } from './PauseModal.tsx';
import { SettingsModal } from './SettingsModal.tsx';
import { WinModal } from './WinModal.tsx';

const initialClient = getEngineClient();

function createDeferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function ModalHarness({ onEscape }: { onEscape: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button type="button" onClick={() => setOpen(true)}>
        Open dialog
      </button>
      <button type="button">Outside button</button>
      {open && (
        <Modal
          title="Test dialog"
          onClose={() => {
            onEscape();
            setOpen(false);
          }}
        >
          <button type="button">First</button>
          <button type="button">Middle</button>
          <button type="button" onClick={() => setOpen(false)}>
            Last
          </button>
        </Modal>
      )}
    </div>
  );
}

beforeEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
  resetGameStoreForTests();
  useSettingsStore.setState({ settings: { ...DEFAULT_SETTINGS } });
  useStatsStore.setState({ stats: emptyStats() });
  setEngineClient(initialClient);
});

afterEach(() => {
  setEngineClient(initialClient);
});

describe('Modal', () => {
  it('moves focus in on open, traps Tab/Shift+Tab, closes on Esc, and returns focus to opener', async () => {
    const user = userEvent.setup();
    const onEscape = vi.fn();

    render(<ModalHarness onEscape={onEscape} />);

    const opener = screen.getByRole('button', { name: 'Open dialog' });
    opener.focus();
    await user.click(opener);

    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog).toHaveAccessibleName('Test dialog');

    const first = within(dialog).getByRole('button', { name: 'First' });
    const middle = within(dialog).getByRole('button', { name: 'Middle' });
    const last = within(dialog).getByRole('button', { name: 'Last' });

    expect(first).toHaveFocus();

    await user.tab();
    expect(middle).toHaveFocus();

    await user.tab();
    expect(last).toHaveFocus();

    await user.tab();
    expect(first).toHaveFocus();

    await user.tab({ shift: true });
    expect(last).toHaveFocus();

    await user.keyboard('{Escape}');
    expect(onEscape).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(opener).toHaveFocus();
  });

  it('ignores repeated Escape keydown while allowing repeated Tab focus wrapping', async () => {
    const user = userEvent.setup();
    const onEscape = vi.fn();

    render(<ModalHarness onEscape={onEscape} />);
    await user.click(screen.getByRole('button', { name: 'Open dialog' }));

    const dialog = screen.getByRole('dialog');
    const first = within(dialog).getByRole('button', { name: 'First' });
    const last = within(dialog).getByRole('button', { name: 'Last' });

    fireEvent.keyDown(window, { key: 'Escape', repeat: true });
    fireEvent.keyDown(window, { key: 'Esc', repeat: true });
    expect(onEscape).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    last.focus();
    fireEvent.keyDown(window, { key: 'Tab', repeat: true });
    expect(first).toHaveFocus();

    fireEvent.keyDown(window, { key: 'Tab', shiftKey: true, repeat: true });
    expect(last).toHaveFocus();

    fireEvent.keyDown(window, { key: 'Escape', repeat: false });
    expect(onEscape).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('renders a blurred backdrop and closes on outside click unless interaction started inside', async () => {
    const user = userEvent.setup();
    const onEscape = vi.fn();

    render(<ModalHarness onEscape={onEscape} />);
    await user.click(screen.getByRole('button', { name: 'Open dialog' }));

    const dialog = screen.getByRole('dialog');
    const backdrop = dialog.parentElement as HTMLElement;
    expect(backdrop).toHaveClass('bg-black/55', 'backdrop-blur-sm');

    await user.click(within(dialog).getByRole('button', { name: 'First' }));
    expect(onEscape).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    fireEvent.mouseDown(dialog);
    fireEvent.click(backdrop);
    expect(onEscape).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    await user.click(backdrop);
    expect(onEscape).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('applies enter and exit animation attributes on open change and restores focus immediately', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    function ControlledHarness() {
      const [open, setOpen] = useState(false);
      return (
        <div>
          <button type="button" onClick={() => setOpen(true)}>
            Open animated
          </button>
          <Modal title="Animated dialog" open={open} onClose={onClose}>
            <button type="button">Inner action</button>
          </Modal>
        </div>
      );
    }

    render(<ControlledHarness />);
    const opener = screen.getByRole('button', { name: 'Open animated' });
    opener.focus();
    await user.click(opener);

    const dialog = screen.getByRole('dialog');
    const backdrop = dialog.parentElement as HTMLElement;
    expect(backdrop).toHaveClass('modal-backdrop');
    expect(backdrop).toHaveAttribute('data-open', 'true');
    expect(backdrop).toHaveAttribute('aria-hidden', 'false');
    expect(dialog).toHaveClass('modal-panel');
    expect(dialog).toHaveAttribute('data-open', 'true');
    expect(screen.getByRole('button', { name: 'Inner action' })).toHaveFocus();
  });

  it('switches to exit animation state when open becomes false, restores focus, and ignores Esc', () => {
    const onClose = vi.fn();
    const opener = document.createElement('button');
    document.body.appendChild(opener);
    opener.focus();

    const { container, rerender } = render(
      <Modal title="Animated dialog" open={true} onClose={onClose}>
        <button type="button">Inner action</button>
      </Modal>,
    );

    const backdrop = container.firstElementChild as HTMLElement;
    const dialog = screen.getByRole('dialog');
    expect(backdrop).toHaveAttribute('data-open', 'true');
    expect(dialog).toHaveAttribute('data-open', 'true');

    rerender(
      <Modal title="Animated dialog" open={false} onClose={onClose}>
        <button type="button">Inner action</button>
      </Modal>,
    );

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(backdrop).toHaveAttribute('data-open', 'false');
    expect(backdrop).toHaveAttribute('aria-hidden', 'true');
    expect(backdrop).toHaveClass('pointer-events-none');
    expect(dialog).toHaveAttribute('data-open', 'false');
    expect(opener).toHaveFocus();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).not.toHaveBeenCalled();

    opener.remove();
  });
});

describe('WinModal', () => {
  it('shows time, lives left, and updated best time, and calls newPuzzle with loading state', async () => {
    const user = userEvent.setup();
    const deferred = createDeferred<GeneratedPuzzle>();
    const client: EngineClient = {
      generate: vi.fn(() => deferred.promise),
    };
    setEngineClient(client);

    const stats = recordWin(emptyStats(), 'easy', 65_000, false, false);
    useStatsStore.setState({ stats });

    const wonGame = {
      ...easyGame(),
      elapsedMs: 65_000,
      lives: 2,
      status: 'won' as const,
    };
    useGameStore.setState({ game: wonGame, view: 'game' });

    render(<WinModal />);

    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent('1:05');
    expect(dialog).toHaveTextContent(/2\s*(?:\/|of)\s*3/);

    await user.keyboard('{Escape}');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(useGameStore.getState().game?.status).toBe('won');

    const nextBtn = within(dialog).getByRole('button', {
      name: /next puzzle/i,
    });
    await user.click(nextBtn);

    expect(client.generate).toHaveBeenCalledWith(
      'easy',
      0,
      expect.any(AbortSignal),
    );
    expect(
      within(dialog).getByRole('button', { name: /loading/i }),
    ).toBeDisabled();

    await act(async () => {
      deferred.resolve(generatePuzzle('easy', 1));
    });
  });

  it('shows error and Home button when Next puzzle fails', async () => {
    const user = userEvent.setup();
    const client: EngineClient = {
      generate: vi.fn(() => Promise.reject(new Error('Generation failed'))),
    };
    setEngineClient(client);

    useGameStore.setState({
      game: { ...easyGame(), elapsedMs: 12_000, status: 'won' },
      view: 'game',
    });

    render(<WinModal />);

    await user.click(screen.getByRole('button', { name: /next puzzle/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Generation failed',
    );

    const homeBtn = screen.getByRole('button', { name: /home/i });
    expect(homeBtn).toBeEnabled();
    await user.click(homeBtn);
    expect(useGameStore.getState().view).toBe('home');
  });

  it('launches confetti canvas animation on win and skips it under reduced motion', () => {
    const clearRect = vi.fn();
    const save = vi.fn();
    const restore = vi.fn();
    const translate = vi.fn();
    const rotate = vi.fn();
    const fillRect = vi.fn();
    const beginPath = vi.fn();
    const arc = vi.fn();
    const fill = vi.fn();

    const getContextSpy = vi
      .spyOn(HTMLCanvasElement.prototype, 'getContext')
      .mockReturnValue({
        clearRect,
        save,
        restore,
        translate,
        rotate,
        fillRect,
        beginPath,
        arc,
        fill,
        setTransform: vi.fn(),
        globalAlpha: 1,
        fillStyle: '',
      } as unknown as CanvasRenderingContext2D);

    let rafId = 0;
    const cancelSpy = vi.spyOn(window, 'cancelAnimationFrame');
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation(() => ++rafId);

    useGameStore.setState({
      game: { ...easyGame(), elapsedMs: 12_000, status: 'won' },
      view: 'game',
    });

    const { container, unmount } = render(<WinModal />);
    const canvas = container.querySelector('canvas');
    expect(canvas).not.toBeNull();
    expect(canvas).toHaveAttribute('aria-hidden', 'true');
    expect(getContextSpy).toHaveBeenCalledWith('2d');
    expect(rafId).toBeGreaterThan(0);

    unmount();
    expect(cancelSpy).toHaveBeenCalled();

    setMatchMedia(true);
    const { container: reducedContainer } = render(<WinModal />);
    expect(reducedContainer.querySelector('canvas')).toBeNull();
  });
});

describe('FailModal', () => {
  it('retries and restores lives, ignores Esc, and shows error with Home when New puzzle fails', async () => {
    const user = userEvent.setup();
    const client: EngineClient = {
      generate: vi.fn(() => Promise.reject(new Error('Offline error'))),
    };
    setEngineClient(client);

    const base = easyGame();
    const cells = [...base.cells];
    cells[0] = 'locked';
    useGameStore.setState({
      game: {
        ...base,
        cells,
        lives: 0,
        status: 'failed',
      },
      view: 'game',
    });

    render(<FailModal />);

    await user.keyboard('{Escape}');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(useGameStore.getState().game?.status).toBe('failed');

    await user.click(screen.getByRole('button', { name: /new puzzle/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Offline error');
    expect(screen.getByRole('button', { name: /home/i })).toBeEnabled();

    await user.click(screen.getByRole('button', { name: /retry/i }));
    const retried = useGameStore.getState().game;
    expect(retried?.status).toBe('playing');
    expect(retried?.lives).toBe(START_LIVES);
    expect(retried?.retried).toBe(true);
    expect(retried?.cells[0]).toBe('empty');
  });
});

describe('PauseModal', () => {
  it('resumes on Resume or Esc and requires two taps for Restart and New puzzle', async () => {
    const user = userEvent.setup();
    const retrySpy = vi.fn();
    const newPuzzleSpy = vi.fn(() => Promise.resolve());
    const goHomeSpy = vi.fn();

    const base = easyGame();
    useGameStore.setState({
      game: base,
      view: 'game',
      paused: true,
      retry: retrySpy,
      newPuzzle: newPuzzleSpy,
      goHome: goHomeSpy,
    });

    const { rerender } = render(<PauseModal />);

    const restartBtn = screen.getByRole('button', { name: /restart/i });
    await user.click(restartBtn);
    expect(retrySpy).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: /restart/i }));
    expect(retrySpy).toHaveBeenCalledTimes(1);

    const newBtn = screen.getByRole('button', { name: /new puzzle/i });
    await user.click(newBtn);
    expect(newPuzzleSpy).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: /new puzzle/i }));
    expect(newPuzzleSpy).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: /home/i }));
    expect(goHomeSpy).toHaveBeenCalledTimes(1);

    await user.keyboard('{Escape}');
    expect(useGameStore.getState().paused).toBe(false);

    useGameStore.setState({ paused: true });
    rerender(<PauseModal />);
    await user.click(screen.getByRole('button', { name: /resume/i }));
    expect(useGameStore.getState().paused).toBe(false);
  });

  it('disables Resume and ignores Esc while loading is true', async () => {
    const user = userEvent.setup();
    const realResume = useGameStore.getState().resume;
    const resumeSpy = vi.fn(() => realResume());

    useGameStore.setState({
      game: easyGame(),
      view: 'game',
      paused: true,
      loading: true,
      resume: resumeSpy,
    });

    const { rerender } = render(<PauseModal />);

    const resumeBtn = screen.getByRole('button', { name: /resume/i });
    expect(resumeBtn).toBeDisabled();

    await user.click(resumeBtn);
    await user.keyboard('{Escape}');
    expect(resumeSpy).not.toHaveBeenCalled();
    expect(useGameStore.getState().paused).toBe(true);

    useGameStore.setState({ loading: false });
    rerender(<PauseModal />);

    expect(screen.getByRole('button', { name: /resume/i })).toBeEnabled();
    await user.keyboard('{Escape}');
    expect(resumeSpy).toHaveBeenCalledTimes(1);
    expect(useGameStore.getState().paused).toBe(false);
  });
});

describe('SettingsModal', () => {
  it('updates Play settings and persists them to localStorage immediately', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    render(<SettingsModal onClose={onClose} />);

    await user.click(screen.getByRole('radio', { name: /double tap/i }));
    await user.click(screen.getByRole('switch', { name: /^auto-crumbs$/i }));
    await user.click(
      screen.getByRole('switch', { name: /auto-crumbs region/i }),
    );
    await user.click(screen.getByRole('switch', { name: /show conflicts/i }));
    await user.click(screen.getByRole('switch', { name: /show timer/i }));

    expect(useSettingsStore.getState().settings).toEqual({
      placementMode: 'double',
      autoCrumbs: true,
      autoCrumbsRegion: true,
      showConflicts: false,
      showTimer: true,
      colourblindPatterns: false,
      theme: 'light',
      sound: true,
      volume: 60,
      vibration: true,
    });
    expect(loadSettings()).toEqual({
      placementMode: 'double',
      autoCrumbs: true,
      autoCrumbsRegion: true,
      showConflicts: false,
      showTimer: true,
      colourblindPatterns: false,
      theme: 'light',
      sound: true,
      volume: 60,
      vibration: true,
    });
  });

  it('shows tier stats on Data tab and requires two taps to reset stats', async () => {
    const user = userEvent.setup();
    const seeded = recordWin(emptyStats(), 'easy', 42_000, false, false);
    useStatsStore.setState({ stats: seeded });

    render(<SettingsModal onClose={vi.fn()} />);

    await user.click(screen.getByRole('tab', { name: /data/i }));

    expect(screen.getByText('Easy')).toBeInTheDocument();
    expect(screen.getByText(/0:42/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /reset stats/i }));
    expect(useStatsStore.getState().stats.tiers.easy.solved).toBe(1);

    await user.click(screen.getByRole('button', { name: /reset stats/i }));
    expect(useStatsStore.getState().stats).toEqual(emptyStats());
    expect(loadStats()).toEqual(emptyStats());
  });

  it('omits Replay tutorial without the prop and renders it on the Play tab when provided', async () => {
    const user = userEvent.setup();
    const onReplayTutorial = vi.fn();

    const { rerender } = render(<SettingsModal onClose={vi.fn()} />);
    expect(
      screen.queryByRole('button', { name: /replay tutorial/i }),
    ).toBeNull();

    rerender(
      <SettingsModal onClose={vi.fn()} onReplayTutorial={onReplayTutorial} />,
    );
    const replayBtn = screen.getByRole('button', { name: /replay tutorial/i });
    expect(replayBtn).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /data/i }));
    expect(
      screen.queryByRole('button', { name: /replay tutorial/i }),
    ).toBeNull();

    await user.click(screen.getByRole('tab', { name: /play/i }));
    await user.click(screen.getByRole('button', { name: /replay tutorial/i }));
    expect(onReplayTutorial).toHaveBeenCalledTimes(1);
  });

  it('defaults Colourblind patterns switch to unchecked and persists toggling it on', async () => {
    const user = userEvent.setup();
    render(<SettingsModal onClose={vi.fn()} />);

    const toggle = screen.getByRole('switch', {
      name: /colourblind patterns/i,
    });
    expect(toggle).toHaveAttribute('aria-checked', 'false');

    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-checked', 'true');
    expect(useSettingsStore.getState().settings.colourblindPatterns).toBe(true);
    expect(loadSettings().colourblindPatterns).toBe(true);
  });

  it('updates Sound, Volume, and Vibration on Sound tab and hides Replay tutorial there', async () => {
    const user = userEvent.setup();
    render(<SettingsModal onClose={vi.fn()} onReplayTutorial={vi.fn()} />);

    const soundTab = screen.getByRole('tab', { name: /sound/i });
    await user.click(soundTab);

    expect(
      screen.queryByRole('button', { name: /replay tutorial/i }),
    ).toBeNull();

    const soundToggle = screen.getByRole('switch', { name: /^sound$/i });
    const volumeSlider = screen.getByRole('slider', { name: /volume/i });
    const vibrationToggle = screen.getByRole('switch', { name: /vibration/i });

    expect(soundToggle).toHaveAttribute('aria-checked', 'true');
    expect(volumeSlider).toHaveValue('60');
    expect(volumeSlider).toHaveAttribute('min', '0');
    expect(volumeSlider).toHaveAttribute('max', '100');
    expect(volumeSlider).toHaveAttribute('step', '5');
    expect(volumeSlider).toHaveAttribute('aria-valuetext', '60%');
    expect(volumeSlider).toHaveClass('min-h-11');
    expect(screen.getByText('60%')).toBeInTheDocument();
    expect(vibrationToggle).toHaveAttribute('aria-checked', 'true');

    await user.click(soundToggle);
    fireEvent.change(volumeSlider, { target: { value: '25' } });
    await user.click(vibrationToggle);

    expect(soundToggle).toHaveAttribute('aria-checked', 'false');
    expect(volumeSlider).toHaveValue('25');
    expect(volumeSlider).toHaveAttribute('aria-valuetext', '25%');
    expect(screen.getByText('25%')).toBeInTheDocument();
    expect(vibrationToggle).toHaveAttribute('aria-checked', 'false');
    expect(useSettingsStore.getState().settings).toMatchObject({
      sound: false,
      volume: 25,
      vibration: false,
    });
    expect(loadSettings()).toMatchObject({
      sound: false,
      volume: 25,
      vibration: false,
    });
  });

  it('switches Theme on Look tab and persists it to localStorage', async () => {
    const user = userEvent.setup();
    render(<SettingsModal onClose={vi.fn()} onReplayTutorial={vi.fn()} />);

    await user.click(screen.getByRole('tab', { name: /look/i }));
    expect(
      screen.queryByRole('button', { name: /replay tutorial/i }),
    ).toBeNull();

    const themeGroup = screen.getByRole('radiogroup', { name: /theme/i });
    expect(
      within(themeGroup).queryByRole('radio', { name: /system/i }),
    ).toBeNull();
    expect(
      within(themeGroup).getByRole('radio', { name: /^light$/i }),
    ).toHaveAttribute('aria-checked', 'true');

    await user.click(
      within(themeGroup).getByRole('radio', { name: /^dark$/i }),
    );
    expect(useSettingsStore.getState().settings.theme).toBe('dark');
    expect(loadSettings().theme).toBe('dark');

    await user.click(
      within(themeGroup).getByRole('radio', { name: /^light$/i }),
    );
    expect(useSettingsStore.getState().settings.theme).toBe('light');
    expect(loadSettings().theme).toBe('light');
    expect(
      screen.queryByRole('radiogroup', { name: /graphics quality/i }),
    ).toBeNull();
  });

  it('shows a short floating tooltip on hover inside each setting region and hides on unhover', async () => {
    const user = userEvent.setup();
    render(<SettingsModal onClose={vi.fn()} />);

    const autoCrumbsSwitch = screen.getByRole('switch', {
      name: /^auto-crumbs$/i,
    });
    expect(screen.queryByRole('tooltip')).toBeNull();

    await user.hover(autoCrumbsSwitch);
    const autoTip = screen.getByRole('tooltip');
    expect(autoTip).toHaveTextContent(/auto-fills crumbs around each/i);
    expect(autoTip).toHaveClass(
      'absolute',
      'tooltip-pop',
      'visible',
      'opacity-100',
    );
    expect(autoTip).toHaveAttribute('data-open', 'true');
    expect(autoTip).toHaveAttribute('data-place', 'below');

    await user.unhover(autoCrumbsSwitch);
    expect(screen.queryByRole('tooltip')).toBeNull();
    expect(autoTip).toHaveAttribute('data-open', 'false');
    expect(autoTip).toHaveAttribute('aria-hidden', 'true');
    expect(autoTip).toHaveClass('invisible', 'opacity-0');

    const placementGroup = screen.getByRole('radiogroup', {
      name: /cookie placement gesture/i,
    });
    await user.hover(placementGroup);
    expect(screen.getByRole('tooltip')).toHaveTextContent(
      /pick how to place the opposite mark/i,
    );
    await user.unhover(placementGroup);
    expect(screen.queryByRole('tooltip')).toBeNull();

    await user.click(screen.getByRole('tab', { name: /look/i }));
    const themeGroup = screen.getByRole('radiogroup', { name: /theme/i });
    expect(screen.queryByRole('tooltip')).toBeNull();
    await user.hover(themeGroup);
    expect(screen.getByRole('tooltip')).toHaveTextContent(
      /switches between light and dark/i,
    );
    await user.unhover(themeGroup);

    await user.click(screen.getByRole('tab', { name: /sound/i }));
    const volumeSlider = screen.getByRole('slider', { name: /volume/i });
    expect(screen.queryByRole('tooltip')).toBeNull();
    await user.hover(volumeSlider);
    const volumeTip = screen.getByRole('tooltip');
    expect(volumeTip).toHaveTextContent(/sets sound effect volume/i);
    expect(volumeTip).toHaveAttribute('data-place', 'above');
    await user.unhover(volumeSlider);
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('hides tooltip immediately on unhover even after clicking a setting, and never shows multiple tooltips', async () => {
    const user = userEvent.setup();
    render(<SettingsModal onClose={vi.fn()} />);

    const autoCrumbsSwitch = screen.getByRole('switch', {
      name: /^auto-crumbs$/i,
    });
    const showTimerSwitch = screen.getByRole('switch', {
      name: /^show timer$/i,
    });

    await user.hover(autoCrumbsSwitch);
    await user.click(autoCrumbsSwitch);
    expect(autoCrumbsSwitch).toHaveAttribute('aria-checked', 'true');
    expect(autoCrumbsSwitch).toHaveFocus();

    await user.unhover(autoCrumbsSwitch);
    expect(screen.queryByRole('tooltip')).toBeNull();

    await user.hover(showTimerSwitch);
    const tips = screen.getAllByRole('tooltip');
    expect(tips).toHaveLength(1);
    expect(tips[0]).toHaveTextContent(/shows or hides the puzzle timer/i);
  });

  it('requires two taps on Factory reset to restore all settings to defaults without clearing stats', async () => {
    const user = userEvent.setup();
    const seededStats = recordWin(emptyStats(), 'easy', 35_000, false, false);
    useStatsStore.setState({ stats: seededStats });
    useSettingsStore.getState().update({
      placementMode: 'long',
      autoCrumbs: true,
      autoCrumbsRegion: true,
      showConflicts: false,
      showTimer: true,
      colourblindPatterns: true,
      theme: 'dark',
      sound: false,
      volume: 20,
      vibration: false,
    });

    render(<SettingsModal onClose={vi.fn()} />);

    const resetBtn = screen.getByRole('button', { name: /factory reset/i });
    await user.click(resetBtn);
    expect(
      screen.getByRole('button', { name: /confirm factory reset/i }),
    ).toBeInTheDocument();
    expect(useSettingsStore.getState().settings.theme).toBe('dark');

    // Switching tab cancels pending confirmation
    await user.click(screen.getByRole('tab', { name: /look/i }));
    const resetAgainBtn = screen.getByRole('button', {
      name: /^factory reset$/i,
    });
    await user.click(resetAgainBtn);
    await user.click(
      screen.getByRole('button', { name: /confirm factory reset/i }),
    );

    expect(useSettingsStore.getState().settings).toEqual(DEFAULT_SETTINGS);
    expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
    expect(useStatsStore.getState().stats.tiers.easy.solved).toBe(1);
  });

  it('animates sliding pill indicators on tabs, gesture, and theme controls and flips On/Off switches', async () => {
    const user = userEvent.setup();
    render(<SettingsModal onClose={vi.fn()} />);

    const tablist = screen.getByRole('tablist', { name: /settings tabs/i });
    const tabThumb = tablist.querySelector(
      '[data-pill-thumb="true"]',
    ) as HTMLElement;
    expect(tabThumb).toHaveClass('pill-thumb');
    expect(tabThumb.style.getPropertyValue('--pill-index')).toBe('0');

    const gestureGroup = screen.getByRole('radiogroup', {
      name: /cookie placement gesture/i,
    });
    const gestureThumb = gestureGroup.querySelector(
      '[data-pill-thumb="true"]',
    ) as HTMLElement;
    expect(gestureThumb).toHaveClass('pill-thumb');
    expect(gestureThumb.style.getPropertyValue('--pill-index')).toBe('0');

    await user.click(screen.getByRole('radio', { name: /double tap/i }));
    expect(gestureThumb.style.getPropertyValue('--pill-index')).toBe('1');
    await user.click(screen.getByRole('radio', { name: /long press/i }));
    expect(gestureThumb.style.getPropertyValue('--pill-index')).toBe('2');

    const autoCrumbs = screen.getByRole('switch', { name: /^auto-crumbs$/i });
    const flipCard = autoCrumbs.querySelector(
      '.switch-flip-card',
    ) as HTMLElement;
    expect(flipCard).toHaveAttribute('data-checked', 'false');
    await user.click(autoCrumbs);
    expect(flipCard).toHaveAttribute('data-checked', 'true');

    await user.click(screen.getByRole('tab', { name: /look/i }));
    expect(tabThumb.style.getPropertyValue('--pill-index')).toBe('1');

    const themeGroup = screen.getByRole('radiogroup', { name: /theme/i });
    const themeThumb = themeGroup.querySelector(
      '[data-pill-thumb="true"]',
    ) as HTMLElement;
    expect(themeThumb).toHaveClass('pill-thumb');
    expect(themeThumb.style.getPropertyValue('--pill-index')).toBe('0');
    await user.click(
      within(themeGroup).getByRole('radio', { name: /^dark$/i }),
    );
    expect(themeThumb.style.getPropertyValue('--pill-index')).toBe('1');
  });
});
