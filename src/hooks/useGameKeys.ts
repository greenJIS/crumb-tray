import { useEffect, useRef } from 'react';
import { NO_HINTS_LEFT_TEXT, NO_HINT_TEXT } from '../lib/text.ts';
import { useGameStore } from '../store/gameStore.ts';

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  const tag = target.tagName.toUpperCase();
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
    return true;
  }
  return target instanceof HTMLElement && target.isContentEditable;
}

export interface UseGameKeysOptions {
  readonly onEmptyHints?: () => void;
  readonly hintOpen?: boolean;
  readonly onDismissHint?: () => void;
}

export function useGameKeys(
  enabled: boolean,
  onNotice: (message: string) => void,
  options: UseGameKeysOptions = {},
): void {
  const onNoticeRef = useRef(onNotice);
  const optionsRef = useRef(options);

  useEffect(() => {
    onNoticeRef.current = onNotice;
    optionsRef.current = options;
  }, [onNotice, options]);

  useEffect(() => {
    if (!enabled) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.repeat) return;
      if (isEditableTarget(event.target)) return;

      const key = event.key.toLowerCase();

      if (
        (event.ctrlKey || event.metaKey) &&
        !event.altKey &&
        !event.shiftKey
      ) {
        if (key === 'z') {
          event.preventDefault();
          useGameStore.getState().undo();
        }
        return;
      }

      if (event.ctrlKey || event.metaKey || event.altKey) return;

      const state = useGameStore.getState();

      if (key === 'u') {
        event.preventDefault();
        state.undo();
      } else if (key === 'h') {
        event.preventDefault();
        if (state.game !== null && state.game.hintsLeft <= 0) {
          if (optionsRef.current.onEmptyHints !== undefined) {
            optionsRef.current.onEmptyHints();
          } else {
            onNoticeRef.current(NO_HINTS_LEFT_TEXT);
          }
          return;
        }
        if (!state.requestHint()) {
          onNoticeRef.current(NO_HINT_TEXT);
        }
      } else if (key === 'a') {
        if (
          state.hint !== null &&
          state.hint.kind === 'step' &&
          state.game !== null &&
          state.game.hintsLeft > 0
        ) {
          event.preventDefault();
          state.applyHint();
        }
      } else if (key === 'm') {
        event.preventDefault();
        state.setActionMode(state.actionMode === 'crumb' ? 'cookie' : 'crumb');
      } else if (key === 'p') {
        event.preventDefault();
        state.togglePause();
      } else if (key === 'escape' || key === 'esc') {
        event.preventDefault();
        const isHintOpen = optionsRef.current.hintOpen ?? state.hint !== null;
        if (isHintOpen) {
          if (optionsRef.current.onDismissHint !== undefined) {
            optionsRef.current.onDismissHint();
          } else {
            state.closeHint();
          }
          return;
        }
        state.togglePause();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [enabled]);
}
