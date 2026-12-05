import { useEffect, useState } from 'react';
import { GameScreen } from './components/screens/GameScreen.tsx';
import { HomeScreen } from './components/screens/HomeScreen.tsx';
import { TutorialScreen } from './components/screens/TutorialScreen.tsx';
import { useAutosave } from './hooks/useAutosave.ts';
import { useGameTimer } from './hooks/useGameTimer.ts';
import { useTheme } from './hooks/useTheme.ts';
import { useGameStore } from './store/gameStore.ts';
import { useSettingsStore } from './store/settingsStore.ts';

export default function App() {
  const view = useGameStore((s) => s.view);
  const boot = useGameStore((s) => s.boot);
  const theme = useSettingsStore((s) => s.settings.theme);
  const [tutorialOpen, setTutorialOpen] = useState(false);

  useTheme(theme);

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
