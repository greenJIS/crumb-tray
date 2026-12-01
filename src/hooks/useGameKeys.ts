import { useEffect, useRef } from 'react';
import { NO_HINT_TEXT } from '../lib/text.ts';
import { useGameStore } from '../store/gameStore.ts';

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  const tag = target.tagName.toUpperCase();
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
    return true;
  }
  return target instanceof HTMLElement && target.isContentEditable;
}

export function useGameKeys(
  enabled: boolean,
  onNotice: (message: string) => void,
): void {
  const onNoticeRef = useRef(onNotice);

  useEffect(() => {
    onNoticeRef.current = onNotice;
  }, [onNotice]);

  useEffect(() => {
    if (!enabled) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.repeat) return;
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (isEditableTarget(event.target)) return;

      const key = event.key.toLowerCase();
      if (key === 'u') {
        event.preventDefault();
        useGameStore.getState().undo();
      } else if (key === 'h') {
        event.preventDefault();
        if (!useGameStore.getState().requestHint()) {
          onNoticeRef.current(NO_HINT_TEXT);
        }
      } else if (key === 'escape' || key === 'esc') {
        event.preventDefault();
        useGameStore.getState().togglePause();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [enabled]);
}
