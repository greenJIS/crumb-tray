import {
  generateAsync,
  type GeneratedPuzzle,
  type TierId,
} from '../engine/index.ts';

export interface EngineClient {
  generate(
    tier: TierId,
    n: number,
    signal: AbortSignal,
  ): Promise<GeneratedPuzzle>;
}

const defaultEngineClient: EngineClient = {
  generate: (tier, n, signal) => generateAsync(tier, n, { signal }),
};

let engineClient: EngineClient = defaultEngineClient;

/**
 * Returns the active puzzle generation client.
 */
export function getEngineClient(): EngineClient {
  return engineClient;
}

/**
 * Replaces the puzzle generation client (used by tests to inject a fake).
 */
export function setEngineClient(client: EngineClient): void {
  engineClient = client;
}
