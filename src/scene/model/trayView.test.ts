import { describe, expect, it } from 'vitest';
import {
  DEFAULT_TRAY_VIEW,
  scrollAfterZoom,
  stepZoom,
  ZOOM_MAX,
  ZOOM_STEP,
} from './trayView.ts';

describe('trayView', () => {
  it('defines expected constants and default view', () => {
    expect(ZOOM_MAX).toBe(2);
    expect(ZOOM_STEP).toBe(1.25);
    expect(DEFAULT_TRAY_VIEW).toEqual({ zoom: 1, moveMode: false });
  });

  it('steps zoom up through 1, 1.25, 1.56, 1.95, 2 and clamps at ZOOM_MAX', () => {
    let zoom = 1;
    const up: number[] = [zoom];
    for (let i = 0; i < 6; i++) {
      zoom = stepZoom(zoom, 1);
      up.push(zoom);
    }
    expect(up).toEqual([1, 1.25, 1.56, 1.95, 2, 2, 2]);
  });

  it('steps zoom down with 2-decimal rounding and clamps at 1', () => {
    expect(stepZoom(1.95, -1)).toBe(1.56);
    expect(stepZoom(1.56, -1)).toBe(1.25);
    expect(stepZoom(1.25, -1)).toBe(1);
    expect(stepZoom(1, -1)).toBe(1);

    expect(stepZoom(2, -1)).toBe(1.6);
    expect(stepZoom(1.6, -1)).toBe(1.28);
    expect(stepZoom(1.28, -1)).toBe(1.02);
    expect(stepZoom(1.02, -1)).toBe(1);
  });

  it('preserves visible centre when extent doubles', () => {
    expect(
      scrollAfterZoom(
        { left: 100, top: 50 },
        { w: 328, h: 400 },
        { w: 400, h: 400 },
        { w: 800, h: 800 },
      ),
    ).toEqual({ left: 364, top: 300 });
  });

  it('centres a tray that did not overflow before', () => {
    expect(
      scrollAfterZoom(
        { left: 0, top: 0 },
        { w: 328, h: 400 },
        { w: 328, h: 400 },
        { w: 528, h: 600 },
      ),
    ).toEqual({ left: 100, top: 100 });
  });

  it('clamps scroll offsets to valid bounds at edges and when smaller than viewport', () => {
    expect(
      scrollAfterZoom(
        { left: 0, top: 0 },
        { w: 328, h: 400 },
        { w: 500, h: 500 },
        { w: 400, h: 400 },
      ),
    ).toEqual({ left: 0, top: 0 });

    expect(
      scrollAfterZoom(
        { left: 572, top: 400 },
        { w: 328, h: 400 },
        { w: 900, h: 800 },
        { w: 628, h: 600 },
      ),
    ).toEqual({ left: 300, top: 200 });

    expect(
      scrollAfterZoom(
        { left: 50, top: 50 },
        { w: 328, h: 400 },
        { w: 400, h: 500 },
        { w: 300, h: 350 },
      ),
    ).toEqual({ left: 0, top: 0 });
  });
});
