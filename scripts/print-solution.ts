import { resolve } from 'node:path';
import process from 'node:process';
import { pathToFileURL } from 'node:url';
import { generatePuzzle } from '../src/engine/generate.ts';
import { TIER_IDS } from '../src/engine/tiers.ts';
import type { TierId } from '../src/engine/types.ts';

/*
 * Browser verification notes (Task 16):
 *
 * Confirmed against src/game/stats.ts: `emptyStats().nextLevel` initializes
 * every tier (including `easy`) at `0`, so a fresh profile starts Easy at
 * level 0 (`npm run solution -- easy 0`).
 *
 * 1) `agent-browser eval` snippet: record `requestAnimationFrame` deltas for
 *    10 seconds and return p95 (ms):
 *
 *    (() => new Promise((resolve) => {
 *      const deltas = [];
 *      let prev = performance.now();
 *      const start = prev;
 *      function step(now) {
 *        deltas.push(now - prev);
 *        prev = now;
 *        if (now - start >= 10000) {
 *          deltas.sort((a, b) => a - b);
 *          const idx = Math.min(deltas.length - 1, Math.floor(deltas.length * 0.95));
 *          resolve({ samples: deltas.length, p95: deltas[idx] });
 *          return;
 *        }
 *        requestAnimationFrame(step);
 *      }
 *      requestAnimationFrame(step);
 *    }))()
 *
 * 2) WebGL-off init script (Task 15):
 *
 *    const origGetContext = HTMLCanvasElement.prototype.getContext;
 *    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
 *      if (type === 'webgl' || type === 'webgl2') {
 *        return null;
 *      }
 *      return origGetContext.call(this, type, ...args);
 *    };
 */

export interface SolutionMove {
  row: number;
  col: number;
}

/**
 * Returns 1-based `{ row, col }` cookie coordinates for `(tier, level)`.
 */
export function solutionMoves(tier: TierId, level: number): SolutionMove[] {
  const { puzzle } = generatePuzzle(tier, level);
  return puzzle.solution.map((col, row) => ({
    row: row + 1,
    col: col + 1,
  }));
}

function parseTier(value: string): TierId | null {
  for (const id of TIER_IDS) {
    if (id === value) return id;
  }
  return null;
}

function parseLevel(value: string): number | null {
  if (!/^\d+$/.test(value)) return null;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) ? parsed : null;
}

function main(): void {
  const args = process.argv.slice(2);
  if (args.length !== 2) {
    console.error(`Usage: npm run solution -- <${TIER_IDS.join('|')}> <level>`);
    process.exit(2);
  }

  const [tierArg, levelArg] = args;
  const tier = parseTier(tierArg);
  if (tier === null) {
    console.error(
      `Unknown tier "${tierArg}". Expected one of: ${TIER_IDS.join(', ')}`,
    );
    process.exit(2);
  }

  const level = parseLevel(levelArg);
  if (level === null) {
    console.error(
      `Invalid level "${levelArg}". Expected a non-negative integer.`,
    );
    process.exit(2);
  }

  console.log(JSON.stringify(solutionMoves(tier, level), null, 2));
}

const entryArg = process.argv[1];
if (
  entryArg !== undefined &&
  pathToFileURL(resolve(entryArg)).href === import.meta.url
) {
  main();
}
