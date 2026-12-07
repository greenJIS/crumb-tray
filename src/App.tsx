import { useEffect, useState } from 'react';
import { LoadingScreen } from './components/LoadingScreen.tsx';
import { GameScreen } from './components/screens/GameScreen.tsx';
import { HomeScreen } from './components/screens/HomeScreen.tsx';
import { TutorialScreen } from './components/screens/TutorialScreen.tsx';
import { useAutosave } from './hooks/useAutosave.ts';
import { useGameTimer } from './hooks/useGameTimer.ts';
import { useModalPresence } from './hooks/useModalPresence.ts';
import { useTheme } from './hooks/useTheme.ts';
import { useGameStore } from './store/gameStore.ts';
import { useSettingsStore } from './store/settingsStore.ts';

export default function App() {
  const view = useGameStore((s) => s.view);
  const loading = useGameStore((s) => s.loading);
  const loadingTarget = useGameStore((s) => s.loadingTarget);
  const boot = useGameStore((s) => s.boot);
  const theme = useSettingsStore((s) => s.settings.theme);
  const [tutorialOpen, setTutorialOpen] = useState(false);

  const showLoading = useModalPresence(loading);

  useTheme(theme);

  if (tutorialOpen && view !== 'home') {
    setTutorialOpen(false);
  }

  useEffect(() => {
    boot();
  }, [boot]);

  useGameTimer();
  useAutosave();

  const screen =
    view === 'game' ? (
      <GameScreen />
    ) : tutorialOpen ? (
      <TutorialScreen onExit={() => setTutorialOpen(false)} />
    ) : (
      <HomeScreen onStartTutorial={() => setTutorialOpen(true)} />
    );

  return (
    <>
      {screen}
      {showLoading && (
        <LoadingScreen
          open={loading}
          tier={loadingTarget?.tier}
          level={loadingTarget?.level}
        />
      )}
    </>
  );
}
