import { describe, expect, it } from 'vitest';
import {
  SETTLE_MS,
  SPRINKLE_COUNT,
  SPRINKLE_LIFE_MS,
  SQUISH_MS,
  WOBBLE_MS,
  WRONG_GHOST_MS,
} from './constants.ts';
import { settle, sprinkleState, squish, wobbleCrack } from './timelines.ts';

describe('timelines', () => {
  describe('squish', () => {
    it('starts below 1, reaches 1 at SQUISH_MS, and stays 1 afterwards', () => {
      expect(squish(0, false).scale).toBeLessThan(1);
      expect(squish(0, false).scale).toBeGreaterThan(0);
      expect(squish(SQUISH_MS, false).scale).toBe(1);
      expect(squish(SQUISH_MS * 3, false).scale).toBe(1);
    });

    it('overshoots slightly via easeOutBack during the transition', () => {
      expect(squish(SQUISH_MS * 0.5, false).scale).toBeGreaterThan(1);
    });

    it('returns end state immediately when reduced is true', () => {
      expect(squish(0, true)).toEqual({ scale: 1 });
    });
  });

  describe('settle', () => {
    it('starts above 0 and settles to 0 at SETTLE_MS', () => {
      expect(settle(0, false).y).toBeGreaterThan(0);
      expect(settle(SETTLE_MS, false).y).toBe(0);
      expect(settle(SETTLE_MS * 2, false).y).toBe(0);
    });

    it('decreases monotonically during the settle duration', () => {
      const start = settle(0, false).y;
      const mid = settle(SETTLE_MS * 0.5, false).y;
      const end = settle(SETTLE_MS, false).y;

      expect(start).toBeGreaterThan(mid);
      expect(mid).toBeGreaterThan(end);
    });

    it('returns end state immediately when reduced is true', () => {
      expect(settle(0, true)).toEqual({ y: 0 });
    });
  });

  describe('wobbleCrack', () => {
    it('is not cracked mid-wobble and cracks by WRONG_GHOST_MS', () => {
      const mid = wobbleCrack(WOBBLE_MS / 2, false);
      const end = wobbleCrack(WRONG_GHOST_MS, false);

      expect(mid.cracked).toBe(false);
      expect(mid.rotZ).not.toBe(0);
      expect(end.cracked).toBe(true);
      expect(end.rotZ).toBe(0);
    });

    it('returns end state immediately when reduced is true', () => {
      expect(wobbleCrack(0, true)).toEqual({ rotZ: 0, cracked: true });
    });
  });

  describe('sprinkleState', () => {
    it('returns the end state at t = 0 when reduced is true with positive scale', () => {
      for (const i of [0, 17, SPRINKLE_COUNT - 1]) {
        const reducedStart = sprinkleState(i, 0, 42, true);
        const fullEnd = sprinkleState(i, SPRINKLE_LIFE_MS, 42, false);

        expect(reducedStart).toEqual(fullEnd);
        expect(reducedStart.scale).toBeGreaterThan(0);
        expect(reducedStart.position[1]).toBeGreaterThanOrEqual(0);
      }
    });

    it('is deterministic for the same seed and i, and differs across i', () => {
      expect(sprinkleState(5, 300, 99, false)).toEqual(
        sprinkleState(5, 300, 99, false),
      );
      expect(sprinkleState(5, 300, 99, false)).not.toEqual(
        sprinkleState(6, 300, 99, false),
      );
      expect(sprinkleState(5, SPRINKLE_LIFE_MS, 99, false)).not.toEqual(
        sprinkleState(6, SPRINKLE_LIFE_MS, 99, false),
      );
    });

    it('starts at or above the tray plane at t = 0 and never falls below y = 0', () => {
      for (let i = 0; i < SPRINKLE_COUNT; i += 10) {
        const atStart = sprinkleState(i, 0, 7, false);
        const midAir = sprinkleState(i, 150, 7, false);
        const atEnd = sprinkleState(i, SPRINKLE_LIFE_MS, 7, false);

        expect(atStart.position[1]).toBeGreaterThanOrEqual(0);
        expect(midAir.position[1]).toBeGreaterThan(atStart.position[1]);
        expect(atEnd.position[1]).toBeGreaterThanOrEqual(0);
      }
    });
  });
});
