import { render, screen } from '@testing-library/react';
import { beforeEach, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from './game/settings.ts';
import { emptyStats } from './game/stats.ts';
import { resetGameStoreForTests } from './store/gameStore.ts';
import { useSettingsStore } from './store/settingsStore.ts';
import { useStatsStore } from './store/statsStore.ts';
import { resetTutorialStoreForTests } from './store/tutorialStore.ts';
import { TUTORIAL_STEPS } from './tutorial/steps.ts';
import App from './App.tsx';

beforeEach(() => {
  localStorage.clear();
  resetGameStoreForTests();
  resetTutorialStoreForTests();
  useSettingsStore.setState({ settings: { ...DEFAULT_SETTINGS } });
  useStatsStore.setState({ stats: emptyStats() });
});

it('renders the Home screen with title, tiers, and Settings', () => {
  render(<App />);
  expect(
    screen.getByRole('heading', { name: 'Crumb Tray' }),
  ).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /easy/i })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /master/i })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /settings/i })).toBeInTheDocument();
});

it('does not render TutorialScreen by default', () => {
  render(<App />);
  expect(screen.queryByRole('button', { name: /skip/i })).toBeNull();
  expect(screen.queryByText(TUTORIAL_STEPS[0].text)).toBeNull();
});
