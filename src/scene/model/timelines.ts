import {
  COOKIE_HEIGHT,
  SETTLE_MS,
  SPRINKLE_COUNT,
  SPRINKLE_GRAVITY,
  SPRINKLE_LIFE_MS,
  SQUISH_MS,
  WOBBLE_MS,
} from './constants.ts';
import { sprinklePaths, type SprinklePath } from './scatter.ts';

const SQUISH_START_SCALE = 0.6;
const SETTLE_START_Y = 0.4;
const WOBBLE_AMPLITUDE = 0.22;
const WOBBLE_HALF_CYCLES = 5;
const MAX_CACHED_SEEDS = 32;

const pathCache = new Map<number, readonly SprinklePath[]>();

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function clamp01(value: number): number {
  return clamp(value, 0, 1);
}

function easeOutCubic(u: number): number {
  return 1 - Math.pow(1 - u, 3);
}

function easeOutBack(u: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2);
}

function getSprinklePaths(seed: number): readonly SprinklePath[] {
  const cached = pathCache.get(seed);
  if (cached) {
    return cached;
  }

  if (pathCache.size >= MAX_CACHED_SEEDS) {
    const oldestKey = pathCache.keys().next().value;
    if (oldestKey !== undefined) {
      pathCache.delete(oldestKey);
    }
  }

  const paths = sprinklePaths(seed, SPRINKLE_COUNT);
  pathCache.set(seed, paths);
  return paths;
}

export function squish(t: number, reduced: boolean): { scale: number } {
  if (reduced) {
    return { scale: 1 };
  }

  const u = clamp01(t / SQUISH_MS);
  const scale = SQUISH_START_SCALE + (1 - SQUISH_START_SCALE) * easeOutBack(u);
  return { scale };
}

export function settle(t: number, reduced: boolean): { y: number } {
  if (reduced) {
    return { y: 0 };
  }

  const u = clamp01(t / SETTLE_MS);
  const y = SETTLE_START_Y * (1 - easeOutCubic(u));
  return { y };
}

export function wobbleCrack(
  t: number,
  reduced: boolean,
): { rotZ: number; cracked: boolean } {
  if (reduced) {
    return { rotZ: 0, cracked: true };
  }

  if (t >= WOBBLE_MS) {
    return { rotZ: 0, cracked: true };
  }

  if (t <= 0) {
    return { rotZ: 0, cracked: false };
  }

  const u = t / WOBBLE_MS;
  const rotZ =
    Math.sin(u * Math.PI * WOBBLE_HALF_CYCLES) * WOBBLE_AMPLITUDE * (1 - u);
  return { rotZ: rotZ === 0 ? 0 : rotZ, cracked: false };
}

export function sprinkleState(
  i: number,
  t: number,
  seed: number,
  reduced: boolean,
): { position: [number, number, number]; scale: number } {
  if (reduced) {
    return sprinkleState(i, SPRINKLE_LIFE_MS, seed, false);
  }

  const paths = getSprinklePaths(seed);
  const path = paths[i];
  if (!path) {
    throw new RangeError(
      `Sprinkle index ${i} out of bounds [0, ${paths.length})`,
    );
  }

  const [dx, dy, dz] = path.dir;
  const vx = dx * path.speed;
  const vy = dy * path.speed;
  const vz = dz * path.speed;

  const y0 = COOKIE_HEIGHT;
  const landSec =
    (vy + Math.sqrt(vy * vy + 2 * SPRINKLE_GRAVITY * y0)) / SPRINKLE_GRAVITY;
  const elapsedSec = clamp(t, 0, SPRINKLE_LIFE_MS) / 1000;
  const flightSec = Math.min(elapsedSec, landSec);

  const x = vx * flightSec;
  const y = Math.max(
    0,
    y0 + vy * flightSec - 0.5 * SPRINKLE_GRAVITY * flightSec * flightSec,
  );
  const z = vz * flightSec;

  return {
    position: [x, y, z],
    scale: 1,
  };
}
