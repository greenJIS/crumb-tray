import {
  COOKIE_HEIGHT,
  RIM,
  SQUASH,
  TILT_RAD,
  TRAY_THICKNESS,
} from './constants.ts';

export interface CameraFit {
  zoom: number;
  position: [number, number, number];
  target: [number, number, number];
  near: number;
  far: number;
}

export function cameraFit(
  size: number,
  canvasW: number,
  canvasH: number,
): CameraFit {
  const width = size + 2 * RIM;
  const height =
    width * SQUASH +
    2 * Math.max(TRAY_THICKNESS, COOKIE_HEIGHT) * Math.sin(TILT_RAD);
  const zoom = Math.min(canvasW / width, canvasH / height);
  const distance = size * 2;

  return {
    zoom,
    position: [0, distance * Math.cos(TILT_RAD), distance * Math.sin(TILT_RAD)],
    target: [0, 0, 0],
    near: 0.1,
    far: size * 6,
  };
}
