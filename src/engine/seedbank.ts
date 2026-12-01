import { BANK_DOMAIN, levelSeed } from './prng.ts';
import easySeeds from './seedbank/easy.json' with { type: 'json' };
import expertSeeds from './seedbank/expert.json' with { type: 'json' };
import hardSeeds from './seedbank/hard.json' with { type: 'json' };
import masterSeeds from './seedbank/master.json' with { type: 'json' };
import mediumSeeds from './seedbank/medium.json' with { type: 'json' };
import type { TierId } from './types.ts';

export { BANK_DOMAIN };

const SEED_BANKS: Record<TierId, readonly number[]> = {
  easy: easySeeds,
  medium: mediumSeeds,
  hard: hardSeeds,
  expert: expertSeeds,
  master: masterSeeds,
};

function getBank(tier: TierId): readonly number[] {
  if (!Object.prototype.hasOwnProperty.call(SEED_BANKS, tier)) {
    throw new RangeError(`unknown tier: ${String(tier)}`);
  }
  return SEED_BANKS[tier];
}

/**
 * Returns the number of pre-vetted banked seeds available for `tier`.
 */
export function bankSize(tier: TierId): number {
  return getBank(tier).length;
}

/**
 * Returns the banked seed for `(tier, n)` when `n < bankSize(tier)`, falling back to `levelSeed(tier, n)`.
 */
export function getLevelSeed(tier: TierId, n: number): number {
  const bank = getBank(tier);
  if (Number.isSafeInteger(n) && n >= 0 && n < bank.length) {
    return bank[n];
  }
  return levelSeed(tier, n);
}
