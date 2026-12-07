import { NOTICE_NEED_DOUBLE_TAP, NOTICE_NEED_HOLD } from '../lib/text.ts';
import type { PlacementMode } from './settings.ts';

export const LONG_PRESS_MS = 500;
export const DOUBLE_TAP_MS = 250;

export interface GestureOutput {
  onTap(cell: number): void;
  onAlt(cell: number): void;
  onNotice(message: string): void;
}

export interface Clock {
  setTimeout(fn: () => void, ms: number): number;
  clearTimeout(id: number): void;
}

export interface GestureMachine {
  down(cell: number): void;
  enter(cell: number): void;
  up(): void;
  cancel(): void;
}

interface PressState {
  readonly cell: number;
  readonly mode: PlacementMode;
  longElapsed: boolean;
  longFired: boolean;
  timerId: number | null;
}

interface TapWindow {
  readonly cell: number;
  readonly held: boolean;
  readonly timerId: number;
}

/**
 * Creates a pure state machine mapping pointer down/enter/up/cancel events to tap, double-tap,
 * and long-press actions while cancelling presses that drag onto another cell.
 */
export function createGestureMachine(
  output: GestureOutput,
  getMode: () => PlacementMode,
  clock: Clock,
): GestureMachine {
  let press: PressState | null = null;
  let tapWindow: TapWindow | null = null;

  function clearPressTimer(target: PressState): void {
    if (target.timerId !== null) {
      clock.clearTimeout(target.timerId);
      target.timerId = null;
    }
  }

  function closeWindow(flushHeld: boolean): void {
    if (tapWindow === null) return;
    const current = tapWindow;
    tapWindow = null;
    clock.clearTimeout(current.timerId);
    if (flushHeld && current.held) {
      output.onTap(current.cell);
    }
  }

  function handleTap(cell: number, mode: PlacementMode): void {
    if (tapWindow !== null && tapWindow.cell === cell) {
      closeWindow(false);
      if (mode === 'long') {
        output.onTap(cell);
        output.onNotice(NOTICE_NEED_HOLD);
      } else {
        output.onAlt(cell);
      }
      return;
    }

    closeWindow(true);

    if (mode === 'long') {
      output.onTap(cell);
      const timerId = clock.setTimeout(() => {
        if (tapWindow?.timerId !== timerId) return;
        tapWindow = null;
      }, DOUBLE_TAP_MS);
      tapWindow = { cell, held: false, timerId };
      return;
    }

    const timerId = clock.setTimeout(() => {
      if (tapWindow?.timerId !== timerId) return;
      const expired = tapWindow;
      tapWindow = null;
      if (expired.held) {
        output.onTap(expired.cell);
      }
    }, DOUBLE_TAP_MS);
    tapWindow = { cell, held: true, timerId };
  }

  function cancel(): void {
    if (press !== null) {
      const current = press;
      press = null;
      clearPressTimer(current);
    }
    closeWindow(false);
  }

  function down(cell: number): void {
    if (press !== null) {
      cancel();
    }

    if (tapWindow !== null && tapWindow.cell !== cell) {
      closeWindow(true);
    }

    const mode = getMode();
    const currentPress: PressState = {
      cell,
      mode,
      longElapsed: false,
      longFired: false,
      timerId: null,
    };

    // In double mode, track LONG_PRESS_MS quietly so up() can show NOTICE_NEED_DOUBLE_TAP.
    currentPress.timerId = clock.setTimeout(() => {
      if (press !== currentPress) return;
      currentPress.timerId = null;
      currentPress.longElapsed = true;
      if (currentPress.mode === 'long' || currentPress.mode === 'both') {
        currentPress.longFired = true;
        output.onAlt(currentPress.cell);
      }
    }, LONG_PRESS_MS);

    press = currentPress;
  }

  function enter(cell: number): void {
    if (press === null || press.longFired || cell === press.cell) return;
    cancel();
  }

  function up(): void {
    if (press === null) return;
    const current = press;
    press = null;
    clearPressTimer(current);

    if (current.longFired) {
      return;
    }

    if (current.longElapsed) {
      output.onNotice(NOTICE_NEED_DOUBLE_TAP);
      return;
    }

    handleTap(current.cell, current.mode);
  }

  return { down, enter, up, cancel };
}
