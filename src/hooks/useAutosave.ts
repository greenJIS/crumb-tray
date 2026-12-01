import { useEffect } from 'react';
import { saveGame } from '../storage/gameStorage.ts';
import { useGameStore } from '../store/gameStore.ts';

function saveIfPlaying(): void {
  const { game } = useGameStore.getState();
  if (game !== null && game.status === 'playing') {
    saveGame(game);
  }
}

export function useAutosave(): void {
  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.hidden) {
        saveIfPlaying();
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pagehide', saveIfPlaying);

    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pagehide', saveIfPlaying);
    };
  }, []);
}
