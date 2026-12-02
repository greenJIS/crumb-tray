export const ZOOM_MAX = 2;
export const ZOOM_STEP = 1.25;

export interface TrayView {
  readonly zoom: number;
  readonly moveMode: boolean;
}

export const DEFAULT_TRAY_VIEW: TrayView = {
  zoom: 1,
  moveMode: false,
};

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function stepZoom(zoom: number, dir: 1 | -1): number {
  const next = dir === 1 ? zoom * ZOOM_STEP : zoom / ZOOM_STEP;
  return clamp(Math.round(next * 100) / 100, 1, ZOOM_MAX);
}

export interface ScrollPoint {
  readonly left: number;
  readonly top: number;
}

export interface ExtentSize {
  readonly w: number;
  readonly h: number;
}

function axisAfterZoom(
  scroll: number,
  viewport: number,
  before: number,
  after: number,
): number {
  const maxScroll = Math.max(0, after - viewport);
  if (before <= 0 || after <= viewport) {
    return 0;
  }
  const next = ((scroll + viewport / 2) / before) * after - viewport / 2;
  return clamp(next, 0, maxScroll);
}

export function scrollAfterZoom(
  scroll: ScrollPoint,
  viewport: ExtentSize,
  before: ExtentSize,
  after: ExtentSize,
): ScrollPoint {
  return {
    left: axisAfterZoom(scroll.left, viewport.w, before.w, after.w),
    top: axisAfterZoom(scroll.top, viewport.h, before.h, after.h),
  };
}
