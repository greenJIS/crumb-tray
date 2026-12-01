import { useEffect } from 'react';
import { GameScreen } from './components/screens/GameScreen.tsx';
import { HomeScreen } from './components/screens/HomeScreen.tsx';
import { useAutosave } from './hooks/useAutosave.ts';
import { useGameTimer } from './hooks/useGameTimer.ts';
import { useGameStore } from './store/gameStore.ts';

export default function App() {
  const view = useGameStore((s) => s.view);
  const boot = useGameStore((s) => s.boot);

  useEffect(() => {
    boot();
  }, [boot]);

  useGameTimer();
  useAutosave();

  return view === 'game' ? <GameScreen /> : <HomeScreen />;
}
