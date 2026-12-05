import { useFrame, useThree } from '@react-three/fiber';
import { useCallback, useEffect, useRef } from 'react';
import { createFrameBudget } from '../model/frameBudget.ts';

export interface CrumbAnimState {
  readonly startTime: number;
  readonly order: number;
}

export interface WrongGhostState {
  readonly cell: number;
  readonly startTime: number;
  readonly endTime: number;
}

export interface SprinkleBurstState {
  readonly startTime: number;
  readonly seed: number;
}

export interface SceneAnimState {
  readonly cookieAnims: Map<number, number>;
  readonly crumbAnims: Map<number, CrumbAnimState>;
  wrongGhost: WrongGhostState | null;
  sprinkleBurst: SprinkleBurstState | null;
}

export function useSceneFrames(
  onError?: () => void,
  trackFps = false,
  onLowFps?: () => void,
): {
  begin: (durationMs: number) => void;
  clear: () => void;
} {
  const invalidate = useThree((s) => s.invalidate);
  const width = useThree((s) => s.size.width);
  const height = useThree((s) => s.size.height);
  const tweenEndsRef = useRef<number[]>([]);
  const onErrorRef = useRef(onError);
  const onLowFpsRef = useRef(onLowFps);
  const budgetRef = useRef(createFrameBudget());
  const wasTweenActiveRef = useRef(false);
  const lastActiveFrameRef = useRef<number | null>(null);

  useEffect(() => {
    onErrorRef.current = onError;
    onLowFpsRef.current = onLowFps;
  });

  useEffect(() => {
    budgetRef.current.reset();
    wasTweenActiveRef.current = false;
    lastActiveFrameRef.current = null;
  }, [trackFps]);

  useEffect(() => {
    invalidate();
  }, [invalidate, width, height]);

  const begin = useCallback(
    (durationMs: number) => {
      if (durationMs > 0) {
        tweenEndsRef.current.push(performance.now() + durationMs);
      }
      invalidate();
    },
    [invalidate],
  );

  const clear = useCallback(() => {
    tweenEndsRef.current.length = 0;
    wasTweenActiveRef.current = false;
    lastActiveFrameRef.current = null;
  }, []);

  useFrame(() => {
    try {
      const ends = tweenEndsRef.current;
      const now = performance.now();

      if (
        trackFps &&
        wasTweenActiveRef.current &&
        (typeof document === 'undefined' ||
          document.visibilityState !== 'hidden')
      ) {
        if (lastActiveFrameRef.current !== null) {
          const delta = now - lastActiveFrameRef.current;
          if (budgetRef.current.record(delta)) {
            onLowFpsRef.current?.();
          }
        }
        lastActiveFrameRef.current = now;
      } else {
        lastActiveFrameRef.current = null;
      }

      if (ends.length === 0) {
        wasTweenActiveRef.current = false;
        return;
      }

      let active = 0;
      for (let i = 0; i < ends.length; i += 1) {
        if (ends[i] > now) {
          ends[active] = ends[i];
          active += 1;
        }
      }
      ends.length = active;
      wasTweenActiveRef.current = active > 0;

      if (active > 0) {
        invalidate();
      }
    } catch {
      tweenEndsRef.current.length = 0;
      wasTweenActiveRef.current = false;
      lastActiveFrameRef.current = null;
      onErrorRef.current?.();
    }
  });

  return { begin, clear };
}
