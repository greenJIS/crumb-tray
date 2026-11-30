import { type GeneratedPuzzle, generatePuzzle } from './generate.ts';
import type { TierId } from './types.ts';

export interface WorkerRequest {
  id: number;
  tier: TierId;
  n: number;
}

export type WorkerResponse =
  { id: number; result: GeneratedPuzzle } | { id: number; error: string };

self.addEventListener('message', (event: MessageEvent<WorkerRequest>) => {
  const { id, tier, n } = event.data;
  try {
    const result = generatePuzzle(tier, n);
    const response: WorkerResponse = { id, result };
    self.postMessage(response);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const response: WorkerResponse = { id, error: message };
    self.postMessage(response);
  }
});
