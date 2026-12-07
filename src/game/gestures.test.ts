import { describe, expect, it, vi } from 'vitest';
import type { PlacementMode } from './settings.ts';
import { NOTICE_NEED_DOUBLE_TAP, NOTICE_NEED_HOLD } from '../lib/text.ts';
import {
  type Clock,
  createGestureMachine,
  DOUBLE_TAP_MS,
  type GestureOutput,
  LONG_PRESS_MS,
} from './gestures.ts';

interface ScheduledTimer {
  id: number;
  at: number;
  fn: () => void;
  cancelled: boolean;
}

function createFakeClock() {
  let now = 0;
  let nextId = 1;
  const timers: ScheduledTimer[] = [];

  const clock: Clock = {
    setTimeout(fn, ms) {
      const id = nextId++;
      timers.push({ id, at: now + ms, fn, cancelled: false });
      return id;
    },
    clearTimeout(id) {
      const target = timers.find((timer) => timer.id === id);
      if (target) target.cancelled = true;
    },
  };

  function advance(ms: number): void {
    const targetTime = now + ms;
    while (true) {
      let next: ScheduledTimer | null = null;
      for (const timer of timers) {
        if (timer.cancelled || timer.at > targetTime) continue;
        if (
          next === null ||
          timer.at < next.at ||
          (timer.at === next.at && timer.id < next.id)
        ) {
          next = timer;
        }
      }
      if (next === null) break;
      next.cancelled = true;
      now = next.at;
      next.fn();
    }
    now = targetTime;
  }

  return { clock, advance };
}

function setup(initialMode: PlacementMode = 'both') {
  let mode = initialMode;
  const { clock, advance } = createFakeClock();
  const output: GestureOutput = {
    onTap: vi.fn(),
    onAlt: vi.fn(),
    onNotice: vi.fn(),
  };
  const machine = createGestureMachine(output, () => mode, clock);
  return {
    machine,
    output,
    advance,
    setMode(next: PlacementMode) {
      mode = next;
    },
  };
}

describe('gestures', () => {
  it('exposes expected timing constants', () => {
    expect(LONG_PRESS_MS).toBe(500);
    expect(DOUBLE_TAP_MS).toBe(250);
  });

  it('rule 1: down starts long-press timer in long and both modes', () => {
    for (const mode of ['long', 'both'] as const) {
      const { machine, output, advance } = setup(mode);
      machine.down(4);
      advance(LONG_PRESS_MS - 1);
      expect(output.onAlt).not.toHaveBeenCalled();

      advance(1);
      expect(output.onAlt).toHaveBeenCalledTimes(1);
      expect(output.onAlt).toHaveBeenCalledWith(4);
      expect(output.onNotice).not.toHaveBeenCalled();
    }
  });

  it('rule 2: moving pointer onto another cell cancels press and prevents long-press or tap marks', () => {
    const { machine, output, advance } = setup('both');

    machine.enter(3);
    machine.down(0);
    machine.enter(0);
    advance(LONG_PRESS_MS - 1);
    expect(output.onAlt).not.toHaveBeenCalled();

    machine.enter(1);
    advance(LONG_PRESS_MS);
    machine.up();
    advance(DOUBLE_TAP_MS);

    expect(output.onTap).not.toHaveBeenCalled();
    expect(output.onAlt).not.toHaveBeenCalled();
    expect(output.onNotice).not.toHaveBeenCalled();
  });

  it('rule 2: moving to a neighbour and back before up cancels the press and marks nothing', () => {
    const { machine, output, advance } = setup('both');
    machine.down(0);
    machine.enter(1);
    machine.enter(0);
    machine.up();
    advance(DOUBLE_TAP_MS);

    expect(output.onTap).not.toHaveBeenCalled();
    expect(output.onAlt).not.toHaveBeenCalled();
    expect(output.onNotice).not.toHaveBeenCalled();
  });

  it('rule 3: up without down does nothing; cancel drops held tap without emitting anything', () => {
    const { machine, output, advance } = setup('both');
    machine.up();
    advance(LONG_PRESS_MS);
    expect(output.onTap).not.toHaveBeenCalled();
    expect(output.onAlt).not.toHaveBeenCalled();
    expect(output.onNotice).not.toHaveBeenCalled();

    const heldTap = setup('double');
    heldTap.machine.down(1);
    heldTap.machine.up();
    vi.clearAllMocks();

    heldTap.machine.cancel();
    heldTap.advance(DOUBLE_TAP_MS * 2);
    expect(heldTap.output.onTap).not.toHaveBeenCalled();
    expect(heldTap.output.onAlt).not.toHaveBeenCalled();
    expect(heldTap.output.onNotice).not.toHaveBeenCalled();
  });

  it('rule 4: in long mode, long press fires onAlt once at 500ms and up at 500ms does not tap', () => {
    const { machine, output, advance } = setup('long');
    machine.down(7);
    advance(LONG_PRESS_MS);
    expect(output.onAlt).toHaveBeenCalledTimes(1);
    expect(output.onAlt).toHaveBeenCalledWith(7);

    machine.up();
    advance(DOUBLE_TAP_MS);
    expect(output.onTap).not.toHaveBeenCalled();
    expect(output.onAlt).toHaveBeenCalledTimes(1);
    expect(output.onNotice).not.toHaveBeenCalled();
  });

  it('rule 4: in double mode, holding >= 500ms emits NOTICE_NEED_DOUBLE_TAP on up and no tap; 499ms still taps', () => {
    const shortPress = setup('double');
    shortPress.machine.down(3);
    shortPress.advance(LONG_PRESS_MS - 1);
    shortPress.machine.up();
    shortPress.advance(DOUBLE_TAP_MS);
    expect(shortPress.output.onNotice).not.toHaveBeenCalled();
    expect(shortPress.output.onTap).toHaveBeenCalledTimes(1);
    expect(shortPress.output.onTap).toHaveBeenCalledWith(3);

    const { machine, output, advance } = setup('double');
    machine.down(3);
    advance(LONG_PRESS_MS);
    expect(output.onAlt).not.toHaveBeenCalled();
    expect(output.onTap).not.toHaveBeenCalled();
    expect(output.onNotice).not.toHaveBeenCalled();

    machine.up();
    expect(output.onNotice).toHaveBeenCalledTimes(1);
    expect(output.onNotice).toHaveBeenCalledWith(NOTICE_NEED_DOUBLE_TAP);
    advance(DOUBLE_TAP_MS);
    expect(output.onTap).not.toHaveBeenCalled();
    expect(output.onAlt).not.toHaveBeenCalled();
  });

  it('rule 4: in both mode, holding >= 500ms calls onAlt and no notice or tap', () => {
    const { machine, output, advance } = setup('both');
    machine.down(8);
    advance(LONG_PRESS_MS);
    machine.up();
    advance(DOUBLE_TAP_MS);

    expect(output.onAlt).toHaveBeenCalledTimes(1);
    expect(output.onAlt).toHaveBeenCalledWith(8);
    expect(output.onNotice).not.toHaveBeenCalled();
    expect(output.onTap).not.toHaveBeenCalled();
  });

  it('rule 5: in double and both modes, single tap holds for 250ms and double tap fires onAlt with no onTap', () => {
    for (const mode of ['double', 'both'] as const) {
      const single = setup(mode);
      single.machine.down(5);
      single.machine.up();
      single.advance(DOUBLE_TAP_MS - 1);
      expect(single.output.onTap).not.toHaveBeenCalled();
      single.advance(1);
      expect(single.output.onTap).toHaveBeenCalledTimes(1);
      expect(single.output.onTap).toHaveBeenCalledWith(5);

      const doubleTap = setup(mode);
      doubleTap.machine.down(5);
      doubleTap.machine.up();
      doubleTap.advance(100);
      doubleTap.machine.down(5);
      doubleTap.machine.up();
      expect(doubleTap.output.onAlt).toHaveBeenCalledTimes(1);
      expect(doubleTap.output.onAlt).toHaveBeenCalledWith(5);

      doubleTap.advance(DOUBLE_TAP_MS * 2);
      expect(doubleTap.output.onTap).not.toHaveBeenCalled();

      doubleTap.machine.down(5);
      doubleTap.machine.up();
      expect(doubleTap.output.onTap).not.toHaveBeenCalled();
      expect(doubleTap.output.onAlt).toHaveBeenCalledTimes(1);
      doubleTap.advance(DOUBLE_TAP_MS);
      expect(doubleTap.output.onTap).toHaveBeenCalledTimes(1);
      expect(doubleTap.output.onTap).toHaveBeenCalledWith(5);
    }
  });

  it('rule 5: in long mode, taps fire onTap at once and a second tap in window also shows NOTICE_NEED_HOLD', () => {
    const { machine, output, advance } = setup('long');
    machine.down(4);
    machine.up();
    expect(output.onTap).toHaveBeenCalledTimes(1);
    expect(output.onTap).toHaveBeenLastCalledWith(4);
    expect(output.onNotice).not.toHaveBeenCalled();

    advance(120);
    machine.down(4);
    machine.up();
    expect(output.onTap).toHaveBeenCalledTimes(2);
    expect(output.onNotice).toHaveBeenCalledTimes(1);
    expect(output.onNotice).toHaveBeenCalledWith(NOTICE_NEED_HOLD);

    advance(DOUBLE_TAP_MS);
    machine.down(4);
    machine.up();
    expect(output.onTap).toHaveBeenCalledTimes(3);
    expect(output.onNotice).toHaveBeenCalledTimes(1);
  });

  it('rule 6: pressing another cell inside the window flushes the held tap first', () => {
    const { machine, output, advance } = setup('double');
    machine.down(1);
    machine.up();
    advance(100);
    expect(output.onTap).not.toHaveBeenCalled();

    machine.down(2);
    expect(output.onTap).toHaveBeenCalledTimes(1);
    expect(output.onTap).toHaveBeenCalledWith(1);

    machine.up();
    advance(DOUBLE_TAP_MS);
    expect(output.onTap).toHaveBeenCalledTimes(2);
    expect(output.onTap).toHaveBeenLastCalledWith(2);
  });

  it('cancels second tap on drag off cell without marking second tap and ignores post-alt enter', () => {
    const sameCellDrag = setup('both');
    sameCellDrag.machine.down(1);
    sameCellDrag.machine.up();
    sameCellDrag.advance(100);
    sameCellDrag.machine.down(1);
    sameCellDrag.machine.enter(2);
    sameCellDrag.machine.up();
    sameCellDrag.advance(DOUBLE_TAP_MS);
    expect(sameCellDrag.output.onTap).not.toHaveBeenCalled();
    expect(sameCellDrag.output.onAlt).not.toHaveBeenCalled();

    const postAltMove = setup('long');
    postAltMove.machine.down(0);
    postAltMove.advance(LONG_PRESS_MS);
    postAltMove.machine.enter(1);
    postAltMove.machine.up();
    expect(postAltMove.output.onAlt).toHaveBeenCalledTimes(1);
    expect(postAltMove.output.onTap).not.toHaveBeenCalled();
  });
});
