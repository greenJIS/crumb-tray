import { useFrame, useThree } from '@react-three/fiber';
import { useCallback, useEffect, useRef } from 'react';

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

export function useSceneFrames(onError?: () => void): {
  begin: (durationMs: number) => void;
  clear: () => void;
} {
  const invalidate = useThree((s) => s.invalidate);
  const width = useThree((s) => s.size.width);
  const height = useThree((s) => s.size.height);
  const tweenEndsRef = useRef<number[]>([]);
  const onErrorRef = useRef(onError);

  useEffect(() => {
    onErrorRef.current = onError;
  });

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
  }, []);

  useFrame(() => {
    try {
      const ends = tweenEndsRef.current;
      if (ends.length === 0) return;

      const now = performance.now();
      let active = 0;
      for (let i = 0; i < ends.length; i += 1) {
        if (ends[i] > now) {
          ends[active] = ends[i];
          active += 1;
        }
      }
      ends.length = active;

      if (active > 0) {
        invalidate();
      }
    } catch {
      tweenEndsRef.current.length = 0;
      onErrorRef.current?.();
    }
  });

  return { begin, clear };
}
