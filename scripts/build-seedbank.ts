import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { performance } from 'node:perf_hooks';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { attemptPuzzle } from '../src/engine/attempt.ts';
import { levelSeed } from '../src/engine/prng.ts';
import { TIER_IDS } from '../src/engine/tiers.ts';
import type { TierId } from '../src/engine/types.ts';

const BANK_DOMAIN = 2 ** 40;
const DEFAULT_COUNT = 300;

function isTierId(value: string): value is TierId {
  return (TIER_IDS as readonly string[]).includes(value);
}

function parseCliArgs(): { tiers: readonly TierId[]; count: number } {
  const { values } = parseArgs({
    args: process.argv.slice(2),
    options: {
      tier: { type: 'string' },
      count: { type: 'string' },
    },
    strict: true,
    allowPositionals: false,
  });

  let tiers: readonly TierId[] = TIER_IDS;
  if (values.tier !== undefined) {
    if (!isTierId(values.tier)) {
      throw new Error(
        `Unknown tier "${values.tier}". Expected one of: ${TIER_IDS.join(', ')}`,
      );
    }
    tiers = [values.tier];
  }

  let count = DEFAULT_COUNT;
  if (values.count !== undefined) {
    const parsed = Number(values.count);
    if (!Number.isInteger(parsed) || parsed < 1) {
      throw new Error(
        `Invalid --count "${values.count}". Expected a positive integer.`,
      );
    }
    count = parsed;
  }

  return { tiers, count };
}

function buildTierSeedBank(
  tier: TierId,
  count: number,
  outDir: string,
): { found: number; tried: number; seconds: number } {
  const seeds: number[] = [];
  const seen = new Set<number>();
  let tried = 0;
  const startMs = performance.now();

  for (let k = 0; seeds.length < count; k++) {
    const seed = levelSeed(tier, BANK_DOMAIN + k);
    tried++;
    if (seen.has(seed)) continue;
    if (attemptPuzzle(tier, seed) !== null) {
      seen.add(seed);
      seeds.push(seed);
    }
  }

  const seconds = (performance.now() - startMs) / 1000;
  mkdirSync(outDir, { recursive: true });
  const outPath = resolve(outDir, `${tier}.json`);
  writeFileSync(outPath, `${JSON.stringify(seeds, null, 2)}\n`, 'utf8');

  return { found: seeds.length, tried, seconds };
}

function main(): void {
  const { tiers, count } = parseCliArgs();
  const scriptDir = dirname(fileURLToPath(import.meta.url));
  const outDir = resolve(scriptDir, '../src/engine/seedbank');

  for (const tier of tiers) {
    const { found, tried, seconds } = buildTierSeedBank(tier, count, outDir);
    const perSeed = seconds / found;
    console.log(
      `[${tier}] seeds found: ${found}, seeds tried: ${tried}, seconds: ${seconds.toFixed(3)}, seconds per banked seed: ${perSeed.toFixed(4)}`,
    );
  }
}

main();
