import {
  COOKIE_HEIGHT,
  RIM,
  SQUASH,
  TILT_RAD,
  TRAY_THICKNESS,
} from './constants.ts';

export interface TrayLayout {
  readonly cellPx: number;
  readonly gridPxW: number;
  readonly gridPxH: number;
  readonly rimPx: number;
  readonly canvasW: number;
  readonly canvasH: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function trayLayout(
  size: number,
  rootW: number,
  overlay: boolean,
): TrayLayout {
  const oc = clamp(rootW / (size + 2 * RIM), 32, 44);
  const canvasW = (size + 2 * RIM) * oc;
  const canvasH =
    ((size + 2 * RIM) * SQUASH +
      2 * Math.max(TRAY_THICKNESS, COOKIE_HEIGHT) * Math.sin(TILT_RAD)) *
    oc;

  if (rootW <= 0 || !overlay) {
    const cellPx = clamp(rootW / size, 32, 44);
    const gridPxW = cellPx * size;
    return {
      cellPx,
      gridPxW,
      gridPxH: gridPxW,
      rimPx: 0,
      canvasW,
      canvasH,
    };
  }

  const cellPx = oc;
  const gridPxW = cellPx * size;
  return {
    cellPx,
    gridPxW,
    gridPxH: gridPxW * SQUASH,
    rimPx: RIM * cellPx,
    canvasW,
    canvasH,
  };
}
