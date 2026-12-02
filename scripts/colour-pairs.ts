import process from 'node:process';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { REGION_HEX } from '../src/components/regionStyles.ts';

type Vec3 = readonly [number, number, number];
type Mat3 = readonly [Vec3, Vec3, Vec3];

const MACHADO_MATRICES: Readonly<Record<'protan' | 'deutan' | 'tritan', Mat3>> =
  {
    protan: [
      [0.152286, 1.052583, -0.204868],
      [0.114503, 0.786281, 0.099216],
      [-0.003882, -0.048116, 1.051998],
    ],
    deutan: [
      [0.367322, 0.860646, -0.227968],
      [0.280085, 0.672501, 0.047413],
      [-0.01182, 0.04294, 0.968881],
    ],
    tritan: [
      [1.255528, -0.076749, -0.178779],
      [-0.078411, 0.930809, 0.147602],
      [0.004733, 0.691367, 0.3039],
    ],
  };

function linearize(channel: number): number {
  const s = channel / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

function hexToLinearRgb(hex: string): Vec3 {
  const r = Number.parseInt(hex.slice(1, 3), 16);
  const g = Number.parseInt(hex.slice(3, 5), 16);
  const b = Number.parseInt(hex.slice(5, 7), 16);
  return [linearize(r), linearize(g), linearize(b)];
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function simulate(mat: Mat3, rgb: Vec3): Vec3 {
  const dot = (row: Vec3) =>
    clamp01(row[0] * rgb[0] + row[1] * rgb[1] + row[2] * rgb[2]);
  return [dot(mat[0]), dot(mat[1]), dot(mat[2])];
}

function linearRgbToLab([r, g, b]: Vec3): Vec3 {
  const x = (0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / 0.95047;
  const y = (0.2126729 * r + 0.7151522 * g + 0.072175 * b) / 1.0;
  const z = (0.0193339 * r + 0.119192 * g + 0.9503041 * b) / 1.08883;
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const fx = f(x);
  const fy = f(y);
  const fz = f(z);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

function cie76(a: Vec3, b: Vec3): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

function main(): void {
  const linear = REGION_HEX.map(hexToLinearRgb);
  const pairs: [number, number, number][] = [];
  let below10 = 0;

  for (let i = 0; i < linear.length; i++) {
    for (let j = i + 1; j < linear.length; j++) {
      let minDist = Infinity;
      for (const mat of Object.values(MACHADO_MATRICES)) {
        const labA = linearRgbToLab(simulate(mat, linear[i]));
        const labB = linearRgbToLab(simulate(mat, linear[j]));
        minDist = Math.min(minDist, cie76(labA, labB));
      }
      if (minDist < 10) below10++;
      if (minDist < 15) pairs.push([i, j, minDist]);
    }
  }

  console.log(`Below 10: ${below10}, Below 15: ${pairs.length}`);
  console.log(JSON.stringify(pairs.map(([i, j]) => [i, j])));
}

const entryArg = process.argv[1];
if (
  entryArg !== undefined &&
  pathToFileURL(resolve(entryArg)).href === import.meta.url
) {
  main();
}
