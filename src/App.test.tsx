import { render, screen } from '@testing-library/react';
import { beforeEach, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from './game/settings.ts';
import { emptyStats } from './game/stats.ts';
import { resetGameStoreForTests } from './store/gameStore.ts';
import { useSettingsStore } from './store/settingsStore.ts';
import { useStatsStore } from './store/statsStore.ts';
import App from './App.tsx';

beforeEach(() => {
  localStorage.clear();
  resetGameStoreForTests();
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
