import { useEffect, useState } from 'react';
import { GameScreen } from './components/screens/GameScreen.tsx';
import { HomeScreen } from './components/screens/HomeScreen.tsx';
import { TutorialScreen } from './components/screens/TutorialScreen.tsx';
import { useAutosave } from './hooks/useAutosave.ts';
import { useGameTimer } from './hooks/useGameTimer.ts';
import { useGameStore } from './store/gameStore.ts';

export default function App() {
  const view = useGameStore((s) => s.view);
  const boot = useGameStore((s) => s.boot);
  const [tutorialOpen, setTutorialOpen] = useState(false);

  if (tutorialOpen && view !== 'home') {
    setTutorialOpen(false);
  }

  useEffect(() => {
    boot();
  }, [boot]);

  useGameTimer();
  useAutosave();

  if (view === 'game') {
    return <GameScreen />;
  }
  return tutorialOpen ? (
    <TutorialScreen onExit={() => setTutorialOpen(false)} />
  ) : (
    <HomeScreen onStartTutorial={() => setTutorialOpen(true)} />
  );
}
