import type { Rng } from './prng.ts';

interface GrowState {
  readonly size: number;
  readonly total: number;
  readonly reg: Int32Array;
  readonly frontier: number[][];
  readonly counts: Int32Array;
  readonly rowMasks: Int32Array;
  readonly colMasks: Int32Array;
  readonly caps: Int32Array;
}

interface BandSpec {
  readonly min: number;
  readonly max: number;
  readonly bandStart: number;
  readonly isLast: boolean;
}

function createGrowState(solution: readonly number[]): GrowState {
  const size = solution.length;
  const total = size * size;
  const reg = new Int32Array(total).fill(-1);
  const frontier = Array.from({ length: size }, () => [] as number[]);
  const counts = new Int32Array(size);
  const rowMasks = new Int32Array(size);
  const colMasks = new Int32Array(size);
  const caps = new Int32Array(size).fill(total);

  const state: GrowState = {
    size,
    total,
    reg,
    frontier,
    counts,
    rowMasks,
    colMasks,
    caps,
  };

  for (let r = 0; r < size; r++) {
    addCell(state, r, r * size + solution[r]);
  }
  return state;
}

function addCell(state: GrowState, regionId: number, cell: number): void {
  const { size, reg, frontier, counts, rowMasks, colMasks } = state;
  reg[cell] = regionId;
  counts[regionId]++;

  const row = Math.floor(cell / size);
  const col = cell % size;
  if (size <= 30) {
    rowMasks[regionId] |= 1 << row;
    colMasks[regionId] |= 1 << col;
  }

  const f = frontier[regionId];
  if (row > 0 && reg[cell - size] === -1) f.push(cell - size);
  if (row + 1 < size && reg[cell + size] === -1) f.push(cell + size);
  if (col > 0 && reg[cell - 1] === -1) f.push(cell - 1);
  if (col + 1 < size && reg[cell + 1] === -1) f.push(cell + 1);
}

function cleanFrontier(state: GrowState, regionId: number): number[] {
  const valid = state.frontier[regionId].filter((c) => state.reg[c] === -1);
  state.frontier[regionId] = valid;
  return valid;
}

function popcount(mask: number): number {
  let v = mask;
  let count = 0;
  while (v !== 0) {
    v &= v - 1;
    count++;
  }
  return count;
}

function growSkewed(state: GrowState, rng: Rng): number {
  const { size, total } = state;
  const weights = new Float64Array(size);
  const order = rng.shuffle(Array.from({ length: size }, (_, i) => i));
  const exponent = size <= 6 ? 1.4 + rng.next() * 2.0 : 0.9 + rng.next() * 2.0;

  for (let idx = 0; idx < size; idx++) {
    weights[order[idx]] = Math.pow((idx + 0.5) / size, exponent) + 0.015;
  }

  let assigned = size;
  while (assigned < total) {
    let totalW = 0;
    const active: number[] = [];
    for (let r = 0; r < size; r++) {
      if (cleanFrontier(state, r).length > 0) {
        active.push(r);
        totalW += weights[r];
      }
    }
    if (active.length === 0) break;

    let roll = rng.next() * totalW;
    let chosen = active[active.length - 1];
    for (const r of active) {
      roll -= weights[r];
      if (roll <= 0) {
        chosen = r;
        break;
      }
    }

    const avail = state.frontier[chosen];
    addCell(state, chosen, avail[rng.int(avail.length)]);
    assigned++;
  }

  return assigned;
}

interface CoordHelper {
  readonly regByCoord: Int32Array;
  readonly coordOf: (cell: number) => number;
  readonly otherCoordOf: (cell: number) => number;
}

function buildCoordHelper(
  solution: readonly number[],
  size: number,
  useCols: boolean,
): CoordHelper {
  const regByCoord = new Int32Array(size);
  for (let r = 0; r < size; r++) {
    regByCoord[useCols ? solution[r] : r] = r;
  }
  return {
    regByCoord,
    coordOf: (cell) => (useCols ? cell % size : Math.floor(cell / size)),
    otherCoordOf: (cell) => (useCols ? Math.floor(cell / size) : cell % size),
  };
}

function growTargetBand(
  state: GrowState,
  solution: readonly number[],
  rng: Rng,
): void {
  const { size, total, counts, caps } = state;
  const useCols = rng.int(2) === 0;
  const atStart = rng.int(2) === 0;
  const { regByCoord, coordOf, otherCoordOf } = buildCoordHelper(
    solution,
    size,
    useCols,
  );

  const solOther = (coord: number): number => {
    const r = regByCoord[coord];
    return useCols ? r : solution[r];
  };

  function walkTo(
    regionId: number,
    minP: number,
    maxP: number,
    targetP: number,
    targetS: number,
    maxSteps: number,
  ): void {
    for (let step = 0; step < maxSteps; step++) {
      const avail = cleanFrontier(state, regionId).filter((c) => {
        const p = coordOf(c);
        return p >= minP && p <= maxP;
      });
      if (avail.length === 0) break;

      avail.sort(
        (a, b) =>
          Math.abs(coordOf(a) - targetP) +
          Math.abs(otherCoordOf(a) - targetS) -
          (Math.abs(coordOf(b) - targetP) +
            Math.abs(otherCoordOf(b) - targetS)),
      );
      const chosen = avail[0];
      addCell(state, regionId, chosen);
      if (coordOf(chosen) === targetP && otherCoordOf(chosen) === targetS) {
        break;
      }
    }
  }

  const base = atStart ? 0 : size - 4;
  const c0 = base;
  const c1 = base + 1;
  const c2 = base + 2;
  const c3 = base + 3;

  walkTo(regByCoord[c0], c0, c1, c1, solOther(c2), 12);
  walkTo(regByCoord[c1], c1, c2, c2, solOther(c3), 12);
  walkTo(regByCoord[c2], c2, c3, c3, solOther(c0), 12);
  walkTo(regByCoord[c3], c0, c3, c0, solOther(c2), 12);

  for (let off = 0; off < 4; off++) {
    const r = regByCoord[base + off];
    const minP = off === 3 ? c0 : base + off;
    const maxP = off === 3 ? c3 : base + off + 1;
    const avail = cleanFrontier(state, r).filter((c) => {
      const p = coordOf(c);
      return p >= minP && p <= maxP;
    });
    if (avail.length > 0) {
      addCell(state, r, avail[rng.int(avail.length)]);
    }
  }

  const f1 = atStart ? 4 : size - 5;
  const f2 = atStart ? 5 : size - 6;
  const fillers = [regByCoord[f1], regByCoord[f2]];
  const anchors: number[] = [];

  for (let coord = 0; coord < size; coord++) {
    if ((coord >= c0 && coord <= c3) || coord === f1 || coord === f2) continue;
    const r = regByCoord[coord];
    anchors.push(r);
    caps[r] = 2 + rng.int(2);
  }

  let assigned = 0;
  for (let r = 0; r < size; r++) assigned += counts[r];

  while (true) {
    const active = anchors.filter(
      (r) => counts[r] < caps[r] && cleanFrontier(state, r).length > 0,
    );
    if (active.length === 0) break;
    const chosen = active[rng.int(active.length)];
    const f = state.frontier[chosen];
    addCell(state, chosen, f[rng.int(f.length)]);
    assigned++;
  }

  while (assigned < total) {
    const activeFillers = fillers.filter(
      (r) => cleanFrontier(state, r).length > 0,
    );
    const pool =
      activeFillers.length > 0
        ? activeFillers
        : Array.from({ length: size }, (_, i) => i).filter(
            (r) => cleanFrontier(state, r).length > 0,
          );
    if (pool.length === 0) break;

    pool.sort((a, b) => counts[a] - counts[b]);
    const chosen = pool[rng.int(Math.min(pool.length, 2))];
    const f = state.frontier[chosen];
    addCell(state, chosen, f[rng.int(f.length)]);
    assigned++;
  }
}

function growMultiBand(
  state: GrowState,
  solution: readonly number[],
  rng: Rng,
): void {
  const { size, total, counts, rowMasks, colMasks, caps } = state;
  const useCols = rng.int(2) === 0;
  const { regByCoord, coordOf, otherCoordOf } = buildCoordHelper(
    solution,
    size,
    useCols,
  );

  const bandSizes =
    size <= 10 ? [2, 2, 2] : rng.int(2) === 0 ? [3, 3, 3] : [4, 4];

  const totalBand = bandSizes.reduce((a, b) => a + b, 0);
  const slack = Math.max(0, size - totalBand);
  let cur = slack > 2 ? rng.int(Math.min(3, slack)) : 0;
  const bandRegBounds = new Map<number, BandSpec>();

  for (const k of bandSizes) {
    if (cur + k > size) break;
    const start = cur;
    for (let offset = 0; offset < k - 1; offset++) {
      const coord = start + offset;
      const r = regByCoord[coord];
      caps[r] = 4 + rng.int(2);
      bandRegBounds.set(r, {
        min: coord,
        max: coord + 1,
        bandStart: start,
        isLast: false,
      });
    }
    const lastR = regByCoord[start + k - 1];
    caps[lastR] = k + 3 + rng.int(3);
    bandRegBounds.set(lastR, {
      min: start,
      max: start + k - 1,
      bandStart: start,
      isLast: true,
    });
    cur += k + (cur + k + 2 < size && slack > 4 ? 1 : 0);
  }

  for (const [r, b] of bandRegBounds) {
    for (let step = 1; step < caps[r]; step++) {
      const avail = cleanFrontier(state, r).filter((c) => {
        const cd = coordOf(c);
        return cd >= b.min && cd <= b.max;
      });
      if (avail.length === 0) break;

      let chosen = avail[rng.int(avail.length)];
      const primMask = useCols ? colMasks[r] : rowMasks[r];
      const secMask = useCols ? rowMasks[r] : colMasks[r];

      if (b.isLast && (primMask & (1 << b.bandStart)) === 0) {
        avail.sort((a, bCell) => coordOf(a) - coordOf(bCell));
        chosen = avail[0];
      } else if (popcount(primMask) < 2) {
        const diffP = avail.filter((c) => (primMask & (1 << coordOf(c))) === 0);
        if (diffP.length > 0) chosen = diffP[rng.int(diffP.length)];
      } else if (popcount(secMask) < 2) {
        const diffS = avail.filter(
          (c) => (secMask & (1 << otherCoordOf(c))) === 0,
        );
        if (diffS.length > 0) chosen = diffS[rng.int(diffS.length)];
      }
      addCell(state, r, chosen);
    }
  }

  const outside = rng.shuffle(
    Array.from({ length: size }, (_, i) => i).filter(
      (r) => !bandRegBounds.has(r),
    ),
  );
  const nf = Math.min(2, outside.length);
  for (let i = 0; i < outside.length; i++) {
    caps[outside[i]] = i < nf ? total : 3 + rng.int(4);
  }

  let assigned = 0;
  for (let r = 0; r < size; r++) assigned += counts[r];

  while (assigned < total) {
    const cappedOutside = outside.filter(
      (r) => counts[r] < caps[r] && cleanFrontier(state, r).length > 0,
    );
    const anyOutside =
      cappedOutside.length > 0
        ? cappedOutside
        : outside.filter((r) => cleanFrontier(state, r).length > 0);
    const pool =
      anyOutside.length > 0
        ? anyOutside
        : Array.from({ length: size }, (_, i) => i).filter(
            (r) => cleanFrontier(state, r).length > 0,
          );
    if (pool.length === 0) break;

    pool.sort((a, b) => counts[a] - counts[b]);
    const r = pool[rng.int(Math.min(pool.length, 3))];
    const f = state.frontier[r];
    addCell(state, r, f[rng.int(f.length)]);
    assigned++;
  }
}

/**
 * Grows `solution.length` 4-connected regions around each planted solution cell, assigning every cell.
 */
export function growRegions(solution: readonly number[], rng: Rng): number[] {
  const size = solution.length;
  if (size === 0) return [];
  if (size === 1) return [0];

  const state = createGrowState(solution);

  if (size <= 8) {
    growSkewed(state, rng);
  } else if (size >= 13) {
    growTargetBand(state, solution, rng);
  } else {
    growMultiBand(state, solution, rng);
  }

  return Array.from(state.reg);
}
