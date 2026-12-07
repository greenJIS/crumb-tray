import { useEffect, useState } from 'react';
import { useReducedMotion } from './useReducedMotion.ts';

export const MODAL_EXIT_MS = 180;
const REDUCED_EXIT_MS = 100;

export function useModalPresence(open: boolean): boolean {
  const reducedMotion = useReducedMotion();
  const [mounted, setMounted] = useState(open);

  if (open && !mounted) {
    setMounted(true);
  }

  useEffect(() => {
    if (open || !mounted) return;
    const timer = window.setTimeout(
      () => setMounted(false),
      reducedMotion ? REDUCED_EXIT_MS : MODAL_EXIT_MS,
    );
    return () => window.clearTimeout(timer);
  }, [open, mounted, reducedMotion]);

  return open || mounted;
}
