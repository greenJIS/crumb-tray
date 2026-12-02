import { describe, expect, it } from 'vitest';
import {
  COOKIE_HEIGHT,
  RIM,
  SQUASH,
  TILT_RAD,
  TRAY_THICKNESS,
} from './constants.ts';
import { trayLayout } from './trayLayout.ts';

describe('trayLayout', () => {
  it('computes full layout for rootW = 328, size 6', () => {
    const layout = trayLayout(6, 328, false);
    expect(layout.cellPx).toBe(44);
    expect(layout.rimPx).toBe(0);
    expect(layout.gridPxW).toBe(44 * 6);
    expect(layout.gridPxH).toBe(layout.gridPxW);
  });

  it('computes overlay layout for rootW = 328, size 8', () => {
    const layout = trayLayout(8, 328, true);
    expect(layout.cellPx).toBeCloseTo(328 / 9.2, 10);
    expect(layout.rimPx).toBeCloseTo(0.6 * layout.cellPx, 10);
    expect(layout.gridPxW).toBeCloseTo(8 * layout.cellPx, 10);
    expect(layout.gridPxH).toBeCloseTo(layout.gridPxW * SQUASH, 10);
  });

  it('clamps cellPx to 32 and lets canvasW exceed rootW at size 16', () => {
    const layout = trayLayout(16, 328, true);
    expect(layout.cellPx).toBe(32);
    expect(layout.canvasW).toBeCloseTo((16 + 1.2) * 32, 10);
    expect(layout.canvasW).toBeGreaterThan(328);
  });

  it.each([5, 10, 16])(
    'returns full layout with cellPx 32 when rootW = 0 (size %i)',
    (size) => {
      for (const overlay of [false, true]) {
        const layout = trayLayout(size, 0, overlay);
        expect(layout.cellPx).toBe(32);
        expect(layout.rimPx).toBe(0);
        expect(layout.gridPxW).toBe(size * 32);
        expect(layout.gridPxH).toBe(layout.gridPxW);
        expect(layout.canvasW).toBeCloseTo((size + 2 * RIM) * 32, 10);
      }
    },
  );

  it.each([5, 10, 16])(
    'matches cameraFit canvas aspect ratio for size %i',
    (size) => {
      const layout = trayLayout(size, 328, true);
      const expectedAspect =
        (size + 1.2) /
        ((size + 1.2) * SQUASH +
          2 * Math.max(TRAY_THICKNESS, COOKIE_HEIGHT) * Math.sin(TILT_RAD));
      expect(
        Math.abs(layout.canvasW / layout.canvasH - expectedAspect),
      ).toBeLessThan(1e-9);
    },
  );

  it.each([5, 10, 16])(
    'uses the same canvas dimensions in full and overlay modes (size %i)',
    (size) => {
      const full = trayLayout(size, 328, false);
      const overlay = trayLayout(size, 328, true);
      expect(full.canvasW).toBe(overlay.canvasW);
      expect(full.canvasH).toBe(overlay.canvasH);
    },
  );

  it.each([6, 9, 16])(
    'matches 3-arg trayLayout when zoom is 1 (size %i)',
    (size) => {
      expect(trayLayout(size, 328, true, 1)).toEqual(
        trayLayout(size, 328, true),
      );
    },
  );

  it('scales overlay cellPx, grid, rim, and canvas dimensions by zoom and reaches >= 44px hit height by 1.56x', () => {
    for (const zoom of [1.25, 1.56, 2]) {
      for (const size of [6, 9, 12, 16]) {
        const base = trayLayout(size, 328, true);
        const scaled = trayLayout(size, 328, true, zoom);
        expect(scaled.cellPx).toBeCloseTo(base.cellPx * zoom, 10);
        expect(scaled.gridPxW).toBeCloseTo(base.gridPxW * zoom, 10);
        expect(scaled.gridPxH).toBeCloseTo(base.gridPxH * zoom, 10);
        expect(scaled.rimPx).toBeCloseTo(base.rimPx * zoom, 10);
        expect(scaled.canvasW).toBeCloseTo(base.canvasW * zoom, 10);
        expect(scaled.canvasH).toBeCloseTo(base.canvasH * zoom, 10);
      }
    }

    for (const size of [5, 6, 7, 8, 9, 10, 16]) {
      const zoomed = trayLayout(size, 328, true, 1.56);
      expect(zoomed.cellPx * SQUASH).toBeGreaterThanOrEqual(44);
    }
  });

  it('ignores zoom in full mode and when rootW is 0', () => {
    expect(trayLayout(8, 328, false, 2)).toEqual(trayLayout(8, 328, false));
    expect(trayLayout(8, 0, true, 2)).toEqual(trayLayout(8, 0, true));
    expect(trayLayout(8, 0, false, 2)).toEqual(trayLayout(8, 0, false));
  });
});
