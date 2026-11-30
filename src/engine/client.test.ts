import { afterEach, describe, expect, it, vi } from 'vitest';
import { generateAsync } from './client.ts';
import { generatePuzzle } from './generate.ts';
import * as engineApi from './index.ts';
import type {
  GeneratedPuzzle,
  Layout,
  Puzzle,
  Step,
  TierId as PublicTierId,
} from './index.ts';
import type { TierId } from './types.ts';
import type { WorkerRequest, WorkerResponse } from './worker.ts';

const TEST_TIMEOUT_MS = 120_000;

interface MockWorkerMessageRecord {
  data: WorkerRequest;
}

class MockWorker extends EventTarget {
  static instances: MockWorker[] = [];

  readonly scriptUrl: string | URL;
  readonly options: WorkerOptions | undefined;
  readonly posted: MockWorkerMessageRecord[] = [];
  terminated = false;
  messageListenerCount = 0;
  errorListenerCount = 0;

  constructor(scriptUrl: string | URL, options?: WorkerOptions) {
    super();
    this.scriptUrl = scriptUrl;
    this.options = options;
    MockWorker.instances.push(this);
  }

  override addEventListener(
    type: string,
    callback: EventListenerOrEventListenerObject | null,
    options?: AddEventListenerOptions | boolean,
  ): void {
    if (callback !== null) {
      if (type === 'message') this.messageListenerCount++;
      if (type === 'error') this.errorListenerCount++;
    }
    super.addEventListener(type, callback, options);
  }

  override removeEventListener(
    type: string,
    callback: EventListenerOrEventListenerObject | null,
    options?: EventListenerOptions | boolean,
  ): void {
    if (callback !== null) {
      if (type === 'message') this.messageListenerCount--;
      if (type === 'error') this.errorListenerCount--;
    }
    super.removeEventListener(type, callback, options);
  }

  postMessage(data: WorkerRequest): void {
    if (this.terminated) {
      throw new Error('Worker has been terminated');
    }
    this.posted.push({ data });
  }

  terminate(): void {
    this.terminated = true;
  }

  emitResponse(response: WorkerResponse): void {
    this.dispatchEvent(new MessageEvent('message', { data: response }));
  }

  emitError(message: string): void {
    this.dispatchEvent(new ErrorEvent('error', { message }));
  }
}

async function flushMicrotasks(): Promise<void> {
  await Promise.resolve();
  await Promise.resolve();
  await new Promise<void>((resolve) => {
    setTimeout(resolve, 0);
  });
}

describe('generateAsync main-thread fallback (no Worker)', () => {
  it(
    'resolves to the same GeneratedPuzzle as generatePuzzle for ("easy", 0)',
    async () => {
      expect(typeof Worker).toBe('undefined');

      const expected = generatePuzzle('easy', 0);
      const actual = await generateAsync('easy', 0);

      expect(actual).toEqual(expected);
    },
    TEST_TIMEOUT_MS,
  );

  it('rejects immediately with AbortError when signal is already aborted', async () => {
    const controller = new AbortController();
    controller.abort();

    let caught: unknown;
    try {
      await generateAsync('easy', 0, { signal: controller.signal });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(DOMException);
    expect((caught as DOMException).name).toBe('AbortError');
  });

  it(
    'rejects with AbortError when aborted before running, resolves a later call, and raises no unhandledRejection',
    async () => {
      const unhandled: unknown[] = [];
      const onUnhandled = (reason: unknown) => {
        unhandled.push(reason);
      };
      process.on('unhandledRejection', onUnhandled);

      try {
        const controller = new AbortController();
        const pending = generateAsync('easy', 0, {
          signal: controller.signal,
        });
        controller.abort();

        let caught: unknown;
        try {
          await pending;
        } catch (err) {
          caught = err;
        }

        expect(caught).toBeInstanceOf(DOMException);
        expect((caught as DOMException).name).toBe('AbortError');

        const later = await generateAsync('easy', 0);
        expect(later).toEqual(generatePuzzle('easy', 0));

        await flushMicrotasks();
        expect(unhandled).toEqual([]);
      } finally {
        process.off('unhandledRejection', onUnhandled);
      }
    },
    TEST_TIMEOUT_MS,
  );

  it(
    'aborts mid-generation via shouldStop when signal aborts after attempt check',
    async () => {
      const controller = new AbortController();
      let aborted = false;
      const proxySignal = {
        get aborted() {
          return aborted;
        },
        addEventListener: controller.signal.addEventListener.bind(
          controller.signal,
        ),
        removeEventListener: controller.signal.removeEventListener.bind(
          controller.signal,
        ),
      } as unknown as AbortSignal;

      // Flip aborted asynchronously on first property read after the entry check
      let reads = 0;
      const dynamicSignal = new Proxy(proxySignal, {
        get(target, prop, receiver) {
          if (prop === 'aborted') {
            reads++;
            if (reads >= 3) {
              aborted = true;
            }
            return aborted;
          }
          return Reflect.get(target, prop, receiver);
        },
      });

      let caught: unknown;
      try {
        await generateAsync('easy', 0, { signal: dynamicSignal });
      } catch (err) {
        caught = err;
      }

      expect(caught).toBeInstanceOf(DOMException);
      expect((caught as DOMException).name).toBe('AbortError');
    },
    TEST_TIMEOUT_MS,
  );
});

describe('generateAsync Web Worker path', () => {
  afterEach(() => {
    MockWorker.instances = [];
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    vi.resetModules();
  });

  it(
    'creates a module Worker, posts request, reuses worker, and resolves result',
    async () => {
      vi.resetModules();
      vi.stubGlobal('Worker', MockWorker);

      const { generateAsync: workerGenerateAsync } =
        await import('./client.ts');
      const expected0 = generatePuzzle('easy', 0);
      const expected1 = generatePuzzle('easy', 1);

      const p0 = workerGenerateAsync('easy', 0);
      expect(MockWorker.instances).toHaveLength(1);
      const worker = MockWorker.instances[0];
      expect(new URL(String(worker.scriptUrl)).pathname).toMatch(
        /\/worker\.ts$/,
      );
      expect(worker.options).toEqual({ type: 'module' });
      expect(worker.posted).toHaveLength(1);
      expect(worker.posted[0].data).toMatchObject({
        tier: 'easy',
        n: 0,
      });

      worker.emitResponse({ id: worker.posted[0].data.id, result: expected0 });
      await expect(p0).resolves.toEqual(expected0);

      const p1 = workerGenerateAsync('easy', 1);
      expect(MockWorker.instances).toHaveLength(1);
      expect(worker.posted).toHaveLength(2);
      worker.emitResponse({ id: worker.posted[1].data.id, result: expected1 });
      await expect(p1).resolves.toEqual(expected1);
    },
    TEST_TIMEOUT_MS,
  );

  it('rejects immediately on already-aborted signal without spawning a Worker', async () => {
    vi.resetModules();
    vi.stubGlobal('Worker', MockWorker);

    const { generateAsync: workerGenerateAsync } = await import('./client.ts');
    const controller = new AbortController();
    controller.abort();

    let caught: unknown;
    try {
      await workerGenerateAsync('easy', 0, { signal: controller.signal });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(DOMException);
    expect((caught as DOMException).name).toBe('AbortError');
    expect(MockWorker.instances).toHaveLength(0);
  });

  it(
    'terminates worker on mid-flight abort, removes listeners, raises no unhandledRejection, and spawns fresh worker next call',
    async () => {
      vi.resetModules();
      vi.stubGlobal('Worker', MockWorker);

      const unhandled: unknown[] = [];
      const onUnhandled = (reason: unknown) => {
        unhandled.push(reason);
      };
      process.on('unhandledRejection', onUnhandled);

      try {
        const { generateAsync: workerGenerateAsync } =
          await import('./client.ts');
        const controller = new AbortController();
        const pending = workerGenerateAsync('easy', 0, {
          signal: controller.signal,
        });

        expect(MockWorker.instances).toHaveLength(1);
        const firstWorker = MockWorker.instances[0];
        const firstId = firstWorker.posted[0].data.id;

        controller.abort();

        let caught: unknown;
        try {
          await pending;
        } catch (err) {
          caught = err;
        }

        expect(caught).toBeInstanceOf(DOMException);
        expect((caught as DOMException).name).toBe('AbortError');
        expect(firstWorker.terminated).toBe(true);
        expect(firstWorker.messageListenerCount).toBe(0);
        expect(firstWorker.errorListenerCount).toBe(0);
        expect(MockWorker.instances).toHaveLength(1);

        // Stray message on old worker after abort must not reject or throw
        firstWorker.emitResponse({
          id: firstId,
          result: generatePuzzle('easy', 0),
        });

        const expectedNext = generatePuzzle('easy', 1);
        const nextPromise = workerGenerateAsync('easy', 1);
        expect(MockWorker.instances).toHaveLength(2);
        const secondWorker = MockWorker.instances[1];
        expect(secondWorker.terminated).toBe(false);
        secondWorker.emitResponse({
          id: secondWorker.posted[0].data.id,
          result: expectedNext,
        });

        await expect(nextPromise).resolves.toEqual(expectedNext);
        await flushMicrotasks();
        expect(unhandled).toEqual([]);
      } finally {
        process.off('unhandledRejection', onUnhandled);
      }
    },
    TEST_TIMEOUT_MS,
  );

  it(
    'rejects with Error on worker error response and ignores abort after settlement',
    async () => {
      vi.resetModules();
      vi.stubGlobal('Worker', MockWorker);

      const { generateAsync: workerGenerateAsync } =
        await import('./client.ts');
      const controller = new AbortController();
      const promise = workerGenerateAsync('easy', 0, {
        signal: controller.signal,
      });

      const worker = MockWorker.instances[0];
      worker.emitResponse({
        id: worker.posted[0].data.id,
        error: 'Generation failed',
      });

      await expect(promise).rejects.toThrow('Generation failed');

      // Aborting after settlement must not terminate the worker
      controller.abort();
      expect(worker.terminated).toBe(false);
    },
    TEST_TIMEOUT_MS,
  );

  it('rejects pending requests and replaces worker on worker ErrorEvent', async () => {
    vi.resetModules();
    vi.stubGlobal('Worker', MockWorker);

    const { generateAsync: workerGenerateAsync } = await import('./client.ts');
    const promise = workerGenerateAsync('easy', 0);

    const firstWorker = MockWorker.instances[0];
    firstWorker.emitError('Worker crashed');

    await expect(promise).rejects.toThrow('Worker crashed');
    expect(firstWorker.terminated).toBe(true);

    const expected = generatePuzzle('easy', 0);
    const retry = workerGenerateAsync('easy', 0);
    expect(MockWorker.instances).toHaveLength(2);
    const secondWorker = MockWorker.instances[1];
    secondWorker.emitResponse({
      id: secondWorker.posted[0].data.id,
      result: expected,
    });
    await expect(retry).resolves.toEqual(expected);
  });

  it(
    'supports concurrent requests resolving out of order and rejects siblings if worker aborts',
    async () => {
      vi.resetModules();
      vi.stubGlobal('Worker', MockWorker);

      const { generateAsync: workerGenerateAsync } =
        await import('./client.ts');
      const expected0 = generatePuzzle('easy', 0);
      const expected1 = generatePuzzle('easy', 1);

      const p0 = workerGenerateAsync('easy', 0);
      const p1 = workerGenerateAsync('easy', 1);

      expect(MockWorker.instances).toHaveLength(1);
      const worker = MockWorker.instances[0];
      expect(worker.posted).toHaveLength(2);
      const id0 = worker.posted[0].data.id;
      const id1 = worker.posted[1].data.id;
      expect(id0).not.toBe(id1);

      worker.emitResponse({ id: id1, result: expected1 });
      await expect(p1).resolves.toEqual(expected1);
      worker.emitResponse({ id: id0, result: expected0 });
      await expect(p0).resolves.toEqual(expected0);

      const controller = new AbortController();
      const aborting = workerGenerateAsync('easy', 0, {
        signal: controller.signal,
      });
      const sibling = workerGenerateAsync('easy', 1);
      controller.abort();

      await expect(aborting).rejects.toMatchObject({ name: 'AbortError' });
      await expect(sibling).rejects.toThrow(/terminated/i);
      expect(worker.terminated).toBe(true);
    },
    TEST_TIMEOUT_MS,
  );

  it(
    'rejects all concurrent requests sharing an AbortSignal with AbortError',
    async () => {
      vi.resetModules();
      vi.stubGlobal('Worker', MockWorker);

      const { generateAsync: workerGenerateAsync } =
        await import('./client.ts');
      const controller = new AbortController();

      const first = workerGenerateAsync('easy', 0, {
        signal: controller.signal,
      });
      const second = workerGenerateAsync('easy', 1, {
        signal: controller.signal,
      });

      expect(MockWorker.instances).toHaveLength(1);
      const worker = MockWorker.instances[0];
      controller.abort();

      let err1: unknown;
      let err2: unknown;
      try {
        await first;
      } catch (err) {
        err1 = err;
      }
      try {
        await second;
      } catch (err) {
        err2 = err;
      }

      expect(err1).toBeInstanceOf(DOMException);
      expect((err1 as DOMException).name).toBe('AbortError');
      expect(err2).toBeInstanceOf(DOMException);
      expect((err2 as DOMException).name).toBe('AbortError');
      expect(worker.terminated).toBe(true);
      expect(worker.messageListenerCount).toBe(0);
      expect(worker.errorListenerCount).toBe(0);
    },
    TEST_TIMEOUT_MS,
  );
});

describe('worker.ts message handler', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.resetModules();
  });

  it(
    'posts { id, result } for valid requests and { id, error } when generatePuzzle throws',
    async () => {
      vi.resetModules();
      const posted: WorkerResponse[] = [];
      const listeners: Array<(event: MessageEvent<WorkerRequest>) => void> = [];

      const origAdd = self.addEventListener.bind(self);
      vi.spyOn(self, 'addEventListener').mockImplementation(((
        type: string,
        listener: EventListenerOrEventListenerObject,
      ) => {
        if (type === 'message' && typeof listener === 'function') {
          listeners.push(
            listener as (event: MessageEvent<WorkerRequest>) => void,
          );
          return;
        }
        origAdd(type, listener);
      }) as typeof self.addEventListener);

      vi.spyOn(self, 'postMessage').mockImplementation(((
        message: WorkerResponse,
      ) => {
        posted.push(message);
      }) as typeof self.postMessage);

      await import('./worker.ts');

      expect(listeners).toHaveLength(1);
      const handler = listeners[0];

      handler(
        new MessageEvent('message', {
          data: { id: 7, tier: 'easy' satisfies TierId, n: 0 },
        }),
      );
      expect(posted[0]).toEqual({
        id: 7,
        result: generatePuzzle('easy', 0),
      });

      handler(
        new MessageEvent('message', {
          data: { id: 8, tier: 'easy' satisfies TierId, n: -1 },
        }),
      );
      expect(posted[1]).toEqual({
        id: 8,
        error: expect.stringMatching(/non-negative safe integer/i),
      });
    },
    TEST_TIMEOUT_MS,
  );
});

describe('engine public API (index.ts)', () => {
  it('exports the full public API surface', () => {
    expect(engineApi.TIER_IDS).toEqual([
      'easy',
      'medium',
      'hard',
      'expert',
      'master',
    ]);
    expect(engineApi.TIERS.easy.minSize).toBe(5);
    expect(typeof engineApi.generatePuzzle).toBe('function');
    expect(typeof engineApi.generateAsync).toBe('function');
    expect(typeof engineApi.findHint).toBe('function');
    expect(typeof engineApi.mostConstrainedRegion).toBe('function');
    expect(typeof engineApi.findWrongCrumbs).toBe('function');
    expect(typeof engineApi.isCorrectCookie).toBe('function');
    expect(typeof engineApi.isSolved).toBe('function');
    expect(typeof engineApi.violations).toBe('function');
    expect(typeof engineApi.isAdjacent).toBe('function');
    expect(typeof engineApi.solve).toBe('function');
    expect(typeof engineApi.countSolutions).toBe('function');
    expect(typeof engineApi.gradePuzzle).toBe('function');

    const tier: PublicTierId = 'easy';
    const layout: Layout = { size: 5, regions: [] };
    const puzzle: Puzzle = { ...layout, solution: [] };
    const generated: GeneratedPuzzle = engineApi.generatePuzzle(tier, 0);
    const step: Step | null = engineApi.findHint(puzzle, []);
    expect(generated.puzzle.size).toBeGreaterThanOrEqual(5);
    expect(step).toBeNull();
  });
});
