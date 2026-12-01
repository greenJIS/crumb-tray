import { describe, expect, it } from 'vitest';
import { cameraFit } from './cameraFit.ts';
import { COOKIE_HEIGHT, RIM, TILT_RAD, TRAY_THICKNESS } from './constants.ts';
import { trayLayout } from './trayLayout.ts';

type Vec3 = readonly [number, number, number];

function sub(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function dot(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function cross(a: Vec3, b: Vec3): Vec3 {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function length(v: Vec3): number {
  return Math.hypot(v[0], v[1], v[2]);
}

function normalize(v: Vec3): Vec3 {
  const len = length(v);
  return [v[0] / len, v[1] / len, v[2] / len];
}

function project(
  p: Vec3,
  position: Vec3,
  target: Vec3,
  zoom: number,
  canvasW: number,
  canvasH: number,
): readonly [number, number] {
  const forward = normalize(sub(target, position));
  const right: Vec3 = [1, 0, 0];
  const up = cross(right, forward);
  const delta = sub(p, target);
  return [
    canvasW / 2 + zoom * dot(delta, right),
    canvasH / 2 - zoom * dot(delta, up),
  ];
}

const SIZES = [5, 10, 16] as const;
const EPS = 1e-9;

function canvasCases(size: number): ReadonlyArray<{
  readonly label: string;
  readonly canvasW: number;
  readonly canvasH: number;
}> {
  const layout = trayLayout(size, 328, true);
  return [
    { label: 'trayLayout', canvasW: layout.canvasW, canvasH: layout.canvasH },
    { label: '1:1', canvasW: 400, canvasH: 400 },
    { label: '4:3', canvasW: 400, canvasH: 300 },
    { label: '9:19', canvasW: 360, canvasH: 760 },
  ];
}

describe('cameraFit', () => {
  it.each(SIZES)(
    'projects tray-plane corners inside canvas for size %i across aspects',
    (size) => {
      const halfSpan = size / 2 + RIM;
      const corners: readonly Vec3[] = [
        [-halfSpan, 0, -halfSpan],
        [halfSpan, 0, -halfSpan],
        [-halfSpan, 0, halfSpan],
        [halfSpan, 0, halfSpan],
      ];

      for (const { canvasW, canvasH } of canvasCases(size)) {
        const fit = cameraFit(size, canvasW, canvasH);
        for (const corner of corners) {
          const [x, y] = project(
            corner,
            fit.position,
            fit.target,
            fit.zoom,
            canvasW,
            canvasH,
          );
          expect(x).toBeGreaterThanOrEqual(-EPS);
          expect(x).toBeLessThanOrEqual(canvasW + EPS);
          expect(y).toBeGreaterThanOrEqual(-EPS);
          expect(y).toBeLessThanOrEqual(canvasH + EPS);
        }
      }
    },
  );

  it.each(SIZES)(
    'is width-bound for trayLayout(size, 328, true) at size %i',
    (size) => {
      const { canvasW, canvasH } = trayLayout(size, 328, true);
      const fit = cameraFit(size, canvasW, canvasH);
      expect(fit.zoom * (size + 2 * RIM)).toBeCloseTo(canvasW, 9);
    },
  );

  it.each(SIZES)(
    'centres the origin and keeps highest/lowest corners inside [0, canvasH] for size %i',
    (size) => {
      const halfSpan = size / 2 + RIM;
      const extremePoints: readonly Vec3[] = [
        [-halfSpan, COOKIE_HEIGHT, -halfSpan],
        [halfSpan, COOKIE_HEIGHT, -halfSpan],
        [-halfSpan, -TRAY_THICKNESS, halfSpan],
        [halfSpan, -TRAY_THICKNESS, halfSpan],
      ];

      for (const { canvasW, canvasH } of canvasCases(size)) {
        const fit = cameraFit(size, canvasW, canvasH);
        expect(fit.target).toEqual([0, 0, 0]);

        const [cx, cy] = project(
          [0, 0, 0],
          fit.position,
          fit.target,
          fit.zoom,
          canvasW,
          canvasH,
        );
        expect(cx).toBeCloseTo(canvasW / 2, 10);
        expect(cy).toBeCloseTo(canvasH / 2, 10);

        for (const point of extremePoints) {
          const [, y] = project(
            point,
            fit.position,
            fit.target,
            fit.zoom,
            canvasW,
            canvasH,
          );
          expect(y).toBeGreaterThanOrEqual(-EPS);
          expect(y).toBeLessThanOrEqual(canvasH + EPS);
        }
      }
    },
  );

  it.each(SIZES)(
    'sets near, far, distance, and TILT_RAD angle from +y for size %i',
    (size) => {
      const fit = cameraFit(size, 400, 400);
      expect(fit.near).toBe(0.1);
      expect(fit.far).toBe(size * 6);

      const offset = sub(fit.position, fit.target);
      expect(length(offset)).toBeCloseTo(size * 2, 10);
      expect(offset[0]).toBe(0);
      expect(offset[1]).toBeGreaterThan(0);
      expect(offset[2]).toBeGreaterThan(0);

      const dir = normalize(offset);
      const angleFromY = Math.acos(dot(dir, [0, 1, 0]));
      expect(angleFromY).toBeCloseTo(TILT_RAD, 10);
    },
  );
});
