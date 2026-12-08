import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_SETTINGS } from '../game/settings.ts';
import { easyGame } from '../game/testing.ts';
import { NO_HINT_TEXT } from '../lib/text.ts';
import { haptics } from '../lib/haptics.ts';
import { sound } from '../lib/sound.ts';
import { toggleCrumb } from '../game/actions.ts';
import type { Hint } from '../game/hints.ts';
import type { GameState } from '../game/types.ts';
import * as gameStorage from '../storage/gameStorage.ts';
import { resetGameStoreForTests, useGameStore } from '../store/gameStore.ts';
import { useSettingsStore } from '../store/settingsStore.ts';
import type { ThemeMode } from '../game/settings.ts';
import { setMatchMedia } from '../test/setup.ts';
import { useAutosave } from './useAutosave.ts';
import { type FeedbackSettings, useGameFeedback } from './useGameFeedback.ts';
import { useGameKeys } from './useGameKeys.ts';
import { useGameTimer } from './useGameTimer.ts';
import { useTheme } from './useTheme.ts';

function setDocumentHidden(hidden: boolean): void {
  Object.defineProperty(document, 'hidden', {
    configurable: true,
    value: hidden,
  });
}

function TimerHarness() {
  useGameTimer();
  return null;
}

function KeysHarness({
  enabled,
  onNotice,
}: {
  enabled: boolean;
  onNotice: (message: string) => void;
}) {
  useGameKeys(enabled, onNotice);
  return (
    <div>
      <input aria-label="test input" />
      <textarea aria-label="test textarea" />
      <select aria-label="test select">
        <option value="a">a</option>
      </select>
    </div>
  );
}

function AutosaveHarness() {
  useAutosave();
  return null;
}

beforeEach(() => {
  localStorage.clear();
  resetGameStoreForTests();
  useSettingsStore.setState({ settings: { ...DEFAULT_SETTINGS } });
  setDocumentHidden(false);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  setDocumentHidden(false);
});

describe('useGameTimer', () => {
  it('adds 1000 ms after 1000 ms while playing in game view', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(10_000));
    vi.spyOn(performance, 'now').mockImplementation(() => Date.now());

    useGameStore.setState({ game: easyGame(), view: 'game', paused: false });
    render(<TimerHarness />);

    act(() => {
      vi.advanceTimersByTime(1000);
    });

    expect(useGameStore.getState().game?.elapsedMs).toBe(1000);
  });

  it('adds nothing while hidden and does not add hidden duration when visible again', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(10_000));
    vi.spyOn(performance, 'now').mockImplementation(() => Date.now());

    useGameStore.setState({ game: easyGame(), view: 'game', paused: false });
    render(<TimerHarness />);

    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(useGameStore.getState().game?.elapsedMs).toBe(500);

    act(() => {
      setDocumentHidden(true);
      document.dispatchEvent(new Event('visibilitychange'));
      vi.advanceTimersByTime(5000);
    });
    expect(useGameStore.getState().game?.elapsedMs).toBe(500);

    act(() => {
      setDocumentHidden(false);
      document.dispatchEvent(new Event('visibilitychange'));
      vi.advanceTimersByTime(500);
    });
    expect(useGameStore.getState().game?.elapsedMs).toBe(1000);
  });

  it('adds nothing while paused and does not add paused duration on resume', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(10_000));
    vi.spyOn(performance, 'now').mockImplementation(() => Date.now());

    useGameStore.setState({ game: easyGame(), view: 'game', paused: false });
    render(<TimerHarness />);

    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(useGameStore.getState().game?.elapsedMs).toBe(500);

    act(() => {
      useGameStore.setState({ paused: true });
    });
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(useGameStore.getState().game?.elapsedMs).toBe(500);

    act(() => {
      useGameStore.setState({ paused: false });
    });
    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(useGameStore.getState().game?.elapsedMs).toBe(1000);
  });

  it('adds nothing while on home view and does not add home duration on return', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(10_000));
    vi.spyOn(performance, 'now').mockImplementation(() => Date.now());

    useGameStore.setState({ game: easyGame(), view: 'home', paused: false });
    render(<TimerHarness />);

    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(useGameStore.getState().game?.elapsedMs).toBe(0);

    act(() => {
      useGameStore.setState({ view: 'game' });
    });
    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(useGameStore.getState().game?.elapsedMs).toBe(500);
  });

  it('keeps counting when showTimer is off', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(10_000));
    vi.spyOn(performance, 'now').mockImplementation(() => Date.now());

    useSettingsStore.setState({
      settings: { ...DEFAULT_SETTINGS, showTimer: false },
    });
    useGameStore.setState({ game: easyGame(), view: 'game', paused: false });
    render(<TimerHarness />);

    act(() => {
      vi.advanceTimersByTime(1000);
    });

    expect(useGameStore.getState().game?.elapsedMs).toBe(1000);
  });

  it('adds nothing while game is null or finished and resets stamp when playing resumes', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(10_000));
    vi.spyOn(performance, 'now').mockImplementation(() => Date.now());

    const won = { ...easyGame(), status: 'won' as const };
    useGameStore.setState({ game: won, view: 'game', paused: false });
    render(<TimerHarness />);

    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(useGameStore.getState().game?.elapsedMs).toBe(0);

    act(() => {
      useGameStore.setState({ game: easyGame() });
    });
    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(useGameStore.getState().game?.elapsedMs).toBe(500);
  });
});

describe('useGameKeys', () => {
  it('handles U, Ctrl/Cmd+Z, M, H, A, P, and Escape hint-first dismiss', () => {
    const onNotice = vi.fn();
    useGameStore.setState({ game: easyGame(), view: 'game', paused: false });
    useGameStore.getState().crumbAt(0);

    render(<KeysHarness enabled={true} onNotice={onNotice} />);

    fireEvent.keyDown(window, { key: 'u' });
    expect(useGameStore.getState().game?.cells[0]).toBe('empty');

    useGameStore.getState().crumbAt(1);
    fireEvent.keyDown(window, { key: 'U' });
    expect(useGameStore.getState().game?.cells[1]).toBe('empty');

    useGameStore.getState().crumbAt(2);
    fireEvent.keyDown(window, { key: 'z', ctrlKey: true });
    expect(useGameStore.getState().game?.cells[2]).toBe('empty');

    useGameStore.getState().crumbAt(3);
    fireEvent.keyDown(window, { key: 'Z', metaKey: true });
    expect(useGameStore.getState().game?.cells[3]).toBe('empty');

    // M toggles actionMode
    expect(useGameStore.getState().actionMode).toBe('crumb');
    fireEvent.keyDown(window, { key: 'm' });
    expect(useGameStore.getState().actionMode).toBe('cookie');
    fireEvent.keyDown(window, { key: 'M' });
    expect(useGameStore.getState().actionMode).toBe('crumb');

    // A does nothing without an open hint
    const applyHintSpy = vi.spyOn(useGameStore.getState(), 'applyHint');
    fireEvent.keyDown(window, { key: 'a' });
    expect(applyHintSpy).not.toHaveBeenCalled();

    const requestHintSpy = vi.spyOn(useGameStore.getState(), 'requestHint');
    fireEvent.keyDown(window, { key: 'h' });
    expect(requestHintSpy).toHaveBeenCalledTimes(1);
    expect(useGameStore.getState().hint).not.toBeNull();

    // First Escape closes open hint without pausing; second Escape pauses
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(useGameStore.getState().hint).toBeNull();
    expect(useGameStore.getState().paused).toBe(false);

    // Re-request hint and apply it with A when step hint
    fireEvent.keyDown(window, { key: 'H' });
    const currentHint = useGameStore.getState().hint;
    if (currentHint?.kind === 'step') {
      fireEvent.keyDown(window, { key: 'a' });
      expect(applyHintSpy).toHaveBeenCalledTimes(1);
    } else {
      fireEvent.keyDown(window, { key: 'Escape' });
    }
    applyHintSpy.mockRestore();

    requestHintSpy.mockReturnValue(false);
    fireEvent.keyDown(window, { key: 'h' });
    expect(onNotice).toHaveBeenCalledWith(NO_HINT_TEXT);
    requestHintSpy.mockRestore();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(useGameStore.getState().paused).toBe(true);

    useGameStore.setState({ paused: false });
    fireEvent.keyDown(window, { key: 'p' });
    expect(useGameStore.getState().paused).toBe(true);
  });

  it('ignores keys when disabled, with modifier keys, or when an input is focused', () => {
    const onNotice = vi.fn();
    useGameStore.setState({ game: easyGame(), view: 'game', paused: false });
    useGameStore.getState().crumbAt(0);

    const { rerender } = render(
      <KeysHarness enabled={false} onNotice={onNotice} />,
    );

    fireEvent.keyDown(window, { key: 'u' });
    fireEvent.keyDown(window, { key: 'z', ctrlKey: true });
    fireEvent.keyDown(window, { key: 'm' });
    fireEvent.keyDown(window, { key: 'p' });
    fireEvent.keyDown(window, { key: 'h' });
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(useGameStore.getState().game?.cells[0]).toBe('crumb');
    expect(useGameStore.getState().actionMode).toBe('crumb');
    expect(useGameStore.getState().hint).toBeNull();
    expect(useGameStore.getState().paused).toBe(false);

    rerender(<KeysHarness enabled={true} onNotice={onNotice} />);

    fireEvent.keyDown(window, { key: 'u', ctrlKey: true });
    fireEvent.keyDown(window, { key: 'u', metaKey: true });
    fireEvent.keyDown(window, { key: 'u', altKey: true });
    fireEvent.keyDown(window, { key: 'z', ctrlKey: true, shiftKey: true });
    fireEvent.keyDown(window, { key: 'z', altKey: true });
    fireEvent.keyDown(window, { key: 'm', ctrlKey: true });
    fireEvent.keyDown(window, { key: 'p', altKey: true });
    expect(useGameStore.getState().game?.cells[0]).toBe('crumb');
    expect(useGameStore.getState().actionMode).toBe('crumb');
    expect(useGameStore.getState().paused).toBe(false);

    for (const label of ['test input', 'test textarea', 'test select']) {
      const el = screen.getByLabelText(label);
      el.focus();
      fireEvent.keyDown(el, { key: 'u' });
      fireEvent.keyDown(el, { key: 'z', ctrlKey: true });
      fireEvent.keyDown(el, { key: 'm' });
      fireEvent.keyDown(el, { key: 'p' });
      fireEvent.keyDown(el, { key: 'h' });
      fireEvent.keyDown(el, { key: 'Escape' });
    }
    expect(useGameStore.getState().game?.cells[0]).toBe('crumb');
    expect(useGameStore.getState().actionMode).toBe('crumb');
    expect(useGameStore.getState().hint).toBeNull();
    expect(useGameStore.getState().paused).toBe(false);
  });

  it('ignores repeated keydown events for u, h, and Escape', () => {
    const onNotice = vi.fn();
    useGameStore.setState({ game: easyGame(), view: 'game', paused: false });
    useGameStore.getState().crumbAt(0);

    const undoSpy = vi.spyOn(useGameStore.getState(), 'undo');
    const requestHintSpy = vi.spyOn(useGameStore.getState(), 'requestHint');
    const togglePauseSpy = vi.spyOn(useGameStore.getState(), 'togglePause');

    render(<KeysHarness enabled={true} onNotice={onNotice} />);

    fireEvent.keyDown(window, { key: 'u', repeat: true });
    fireEvent.keyDown(window, { key: 'h', repeat: true });
    fireEvent.keyDown(window, { key: 'Escape', repeat: true });
    fireEvent.keyDown(window, { key: 'Esc', repeat: true });

    expect(undoSpy).not.toHaveBeenCalled();
    expect(requestHintSpy).not.toHaveBeenCalled();
    expect(togglePauseSpy).not.toHaveBeenCalled();
    expect(onNotice).not.toHaveBeenCalled();
    expect(useGameStore.getState().game?.cells[0]).toBe('crumb');
    expect(useGameStore.getState().hint).toBeNull();
    expect(useGameStore.getState().paused).toBe(false);

    fireEvent.keyDown(window, { key: 'u', repeat: false });
    expect(undoSpy).toHaveBeenCalledTimes(1);
    expect(useGameStore.getState().game?.cells[0]).toBe('empty');
  });
});

describe('useAutosave', () => {
  it('saves on pagehide and visibilitychange to hidden when playing', () => {
    const saveSpy = vi.spyOn(gameStorage, 'saveGame');
    const game = easyGame();
    useGameStore.setState({ game, view: 'game' });

    render(<AutosaveHarness />);

    window.dispatchEvent(new Event('pagehide'));
    expect(saveSpy).toHaveBeenCalledTimes(1);
    expect(saveSpy).toHaveBeenLastCalledWith(game);

    setDocumentHidden(false);
    document.dispatchEvent(new Event('visibilitychange'));
    expect(saveSpy).toHaveBeenCalledTimes(1);

    setDocumentHidden(true);
    document.dispatchEvent(new Event('visibilitychange'));
    expect(saveSpy).toHaveBeenCalledTimes(2);
  });

  it('saves nothing for a null or finished game', () => {
    const saveSpy = vi.spyOn(gameStorage, 'saveGame');
    useGameStore.setState({ game: null, view: 'home' });

    render(<AutosaveHarness />);

    window.dispatchEvent(new Event('pagehide'));
    setDocumentHidden(true);
    document.dispatchEvent(new Event('visibilitychange'));
    expect(saveSpy).not.toHaveBeenCalled();

    const won = { ...easyGame(), status: 'won' as const };
    useGameStore.setState({ game: won, view: 'game' });
    window.dispatchEvent(new Event('pagehide'));
    document.dispatchEvent(new Event('visibilitychange'));
    expect(saveSpy).not.toHaveBeenCalled();
  });
});

function FeedbackHarness({
  game,
  hint,
  settings,
}: {
  game: GameState | null;
  hint: Hint | null;
  settings: FeedbackSettings;
}) {
  useGameFeedback(game, hint, settings);
  return null;
}

describe('useGameFeedback', () => {
  it('plays sound and triggers haptics on gameplay transitions and ignores ticks or settings-only renders', () => {
    const playSpy = vi.spyOn(sound, 'play').mockImplementation(() => {});
    const hapticSpy = vi.spyOn(haptics, 'tap').mockImplementation(() => {});
    const g0 = easyGame();
    const prefs: FeedbackSettings = {
      sound: true,
      volume: 75,
      vibration: false,
    };

    const { rerender } = render(
      <FeedbackHarness game={g0} hint={null} settings={prefs} />,
    );
    expect(playSpy).not.toHaveBeenCalled();
    expect(hapticSpy).not.toHaveBeenCalled();

    const g1 = toggleCrumb(g0, 0);
    rerender(<FeedbackHarness game={g1} hint={null} settings={prefs} />);
    expect(playSpy).toHaveBeenCalledWith('crumb', { sound: true, volume: 75 });
    expect(hapticSpy).toHaveBeenCalledWith('crumb', false);

    const g1Ticked = { ...g1, elapsedMs: 1000 };
    rerender(
      <FeedbackHarness
        game={g1Ticked}
        hint={null}
        settings={{ sound: true, volume: 30, vibration: true }}
      />,
    );
    expect(playSpy).toHaveBeenCalledTimes(1);
    expect(hapticSpy).toHaveBeenCalledTimes(1);

    const g2 = toggleCrumb(g1Ticked, 1);
    rerender(
      <FeedbackHarness
        game={g2}
        hint={null}
        settings={{ sound: true, volume: 30, vibration: true }}
      />,
    );
    expect(playSpy).toHaveBeenCalledTimes(2);
    expect(playSpy).toHaveBeenLastCalledWith('crumb', {
      sound: true,
      volume: 30,
    });
    expect(hapticSpy).toHaveBeenLastCalledWith('crumb', true);
  });
});

function ThemeHarness({ theme }: { theme: ThemeMode }) {
  const resolved = useTheme(theme);
  return <span data-testid="resolved-theme">{resolved}</span>;
}

describe('useTheme', () => {
  afterEach(() => {
    setMatchMedia(false);
    document.querySelector('meta[name="color-scheme"]')?.remove();
  });

  it('returns active theme and updates meta tag', () => {
    setMatchMedia(true);
    const { rerender } = render(<ThemeHarness theme="light" />);
    expect(screen.getByTestId('resolved-theme')).toHaveTextContent('light');
    expect(document.querySelector('meta[name="color-scheme"]')).toHaveAttribute(
      'content',
      'light',
    );

    rerender(<ThemeHarness theme="dark" />);
    expect(screen.getByTestId('resolved-theme')).toHaveTextContent('dark');
    expect(document.querySelector('meta[name="color-scheme"]')).toHaveAttribute(
      'content',
      'dark',
    );

    rerender(<ThemeHarness theme="light" />);
    expect(screen.getByTestId('resolved-theme')).toHaveTextContent('light');
    expect(document.querySelector('meta[name="color-scheme"]')).toHaveAttribute(
      'content',
      'light',
    );
  });
});
