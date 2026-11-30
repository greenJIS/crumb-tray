import {
  type GeneratedPuzzle,
  GenerationError,
  generatePuzzle,
} from './generate.ts';
import type { TierId } from './types.ts';
import type { WorkerRequest, WorkerResponse } from './worker.ts';

interface PendingRequest {
  resolve: (puzzle: GeneratedPuzzle) => void;
  reject: (reason: unknown) => void;
  cleanupAbort: () => void;
  signal: AbortSignal | undefined;
}

let worker: Worker | null = null;
let listenersAttached = false;
let nextRequestId = 1;
const pending = new Map<number, PendingRequest>();

function createAbortError(): DOMException {
  return new DOMException('Aborted', 'AbortError');
}

function attachWorkerListeners(target: Worker): void {
  if (listenersAttached) return;
  target.addEventListener('message', handleWorkerMessage);
  target.addEventListener('error', handleWorkerError);
  listenersAttached = true;
}

function detachWorkerListeners(target: Worker): void {
  if (!listenersAttached) return;
  target.removeEventListener('message', handleWorkerMessage);
  target.removeEventListener('error', handleWorkerError);
  listenersAttached = false;
}

function resetWorker(reason: Error): void {
  const currentWorker = worker;
  worker = null;
  if (currentWorker !== null) {
    detachWorkerListeners(currentWorker);
    currentWorker.terminate();
  }

  const remaining = Array.from(pending.values());
  pending.clear();
  for (const entry of remaining) {
    entry.cleanupAbort();
    entry.reject(entry.signal?.aborted ? createAbortError() : reason);
  }
}

function handleWorkerMessage(event: MessageEvent<WorkerResponse>): void {
  const response = event.data;
  const entry = pending.get(response.id);
  if (entry === undefined) {
    return;
  }

  pending.delete(response.id);
  entry.cleanupAbort();

  if (pending.size === 0 && worker !== null) {
    detachWorkerListeners(worker);
  }

  if ('error' in response) {
    entry.reject(new Error(response.error));
    return;
  }
  entry.resolve(response.result);
}

function handleWorkerError(event: ErrorEvent): void {
  const message = event.message || 'Worker error';
  resetWorker(new Error(message));
}

function generateInWorker(
  tier: TierId,
  n: number,
  signal: AbortSignal | undefined,
): Promise<GeneratedPuzzle> {
  return new Promise<GeneratedPuzzle>((resolve, reject) => {
    if (worker === null) {
      worker = new Worker(new URL('./worker.ts', import.meta.url), {
        type: 'module',
      });
    }
    const activeWorker = worker;
    attachWorkerListeners(activeWorker);

    const id = nextRequestId++;
    let settled = false;

    const cleanupAbort = (): void => {
      signal?.removeEventListener('abort', onAbort);
    };

    const onAbort = (): void => {
      if (settled) return;
      settled = true;
      pending.delete(id);
      cleanupAbort();
      resetWorker(new Error('Worker terminated'));
      reject(createAbortError());
    };

    signal?.addEventListener('abort', onAbort, { once: true });

    pending.set(id, {
      resolve: (puzzle) => {
        settled = true;
        resolve(puzzle);
      },
      reject: (reason) => {
        settled = true;
        reject(reason);
      },
      cleanupAbort,
      signal,
    });

    const request: WorkerRequest = { id, tier, n };
    try {
      activeWorker.postMessage(request);
    } catch (err) {
      if (!settled) {
        settled = true;
        pending.delete(id);
        cleanupAbort();
        if (pending.size === 0 && worker === activeWorker) {
          detachWorkerListeners(activeWorker);
        }
        reject(err);
      }
    }
  });
}

/**
 * Generates a puzzle asynchronously in a module Web Worker when available,
 * falling back to an async-yielded main-thread run with abort polling.
 */
export async function generateAsync(
  tier: TierId,
  n: number,
  options?: { signal?: AbortSignal },
): Promise<GeneratedPuzzle> {
  const signal = options?.signal;
  if (signal?.aborted) {
    throw createAbortError();
  }

  if (typeof Worker === 'undefined') {
    await Promise.resolve();
    if (signal?.aborted) {
      throw createAbortError();
    }
    try {
      return generatePuzzle(tier, n, {
        shouldStop: () => Boolean(signal?.aborted),
      });
    } catch (err) {
      if (err instanceof GenerationError && signal?.aborted) {
        throw createAbortError();
      }
      throw err;
    }
  }

  return generateInWorker(tier, n, signal);
}
