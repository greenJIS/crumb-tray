import { useEffect } from 'react';
import { useGameStore } from '../store/gameStore.ts';

const TICK_INTERVAL_MS = 250;

export function useGameTimer(): void {
  const view = useGameStore((s) => s.view);
  const paused = useGameStore((s) => s.paused);
  const status = useGameStore((s) => s.game?.status ?? null);
  const tick = useGameStore((s) => s.tick);

  useEffect(() => {
    const active = view === 'game' && status === 'playing' && !paused;
    if (!active) return;

    let lastStamp: number | null = document.hidden ? null : performance.now();

    const onVisibilityChange = () => {
      if (document.hidden) {
        lastStamp = null;
      } else {
        lastStamp = performance.now();
      }
    };

    const id = window.setInterval(() => {
      if (document.hidden) {
        lastStamp = null;
        return;
      }
      const now = performance.now();
      if (lastStamp === null) {
        lastStamp = now;
        return;
      }
      const delta = now - lastStamp;
      lastStamp = now;
      if (delta > 0) {
        tick(delta);
      }
    }, TICK_INTERVAL_MS);

    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [view, paused, status, tick]);
}
