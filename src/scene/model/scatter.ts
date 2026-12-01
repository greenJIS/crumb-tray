import { createRng } from '../../engine/prng.ts';
import { SPRINKLE_LAUNCH_SPEED } from './constants.ts';

export interface SprinklePath {
  readonly dir: readonly [number, number, number];
  readonly speed: number;
}

const CRUMB_OFFSET_BOUND = 0.35;

export function crumbOffsets(
  seed: number,
  cell: number,
): readonly (readonly [number, number])[] {
  const cellSeed = (seed ^ Math.imul(cell + 1, 0x9e3779b1)) >>> 0;
  const rng = createRng(cellSeed);
  const count = 3 + rng.int(3);
  const offsets: [number, number][] = [];

  for (let i = 0; i < count; i += 1) {
    const x = (rng.next() * 2 - 1) * CRUMB_OFFSET_BOUND;
    const z = (rng.next() * 2 - 1) * CRUMB_OFFSET_BOUND;
    offsets.push([x, z]);
  }

  return offsets;
}

export function sprinklePaths(
  seed: number,
  count: number,
): readonly SprinklePath[] {
  const rng = createRng(seed);
  const paths: SprinklePath[] = [];

  for (let i = 0; i < count; i += 1) {
    const theta = rng.next() * Math.PI * 2;
    const dy = 0.45 + rng.next() * 0.55;
    const horiz = Math.sqrt(1 - dy * dy);
    const speed = SPRINKLE_LAUNCH_SPEED * (0.65 + rng.next() * 0.7);

    paths.push({
      dir: [Math.cos(theta) * horiz, dy, Math.sin(theta) * horiz],
      speed,
    });
  }

  return paths;
}
