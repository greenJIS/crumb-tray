import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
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

it('opens tutorial from offer Start, keeps offer on Escape, and hides offer after Skip', async () => {
  const user = userEvent.setup();
  render(<App />);

  await user.click(screen.getByRole('button', { name: /^start$/i }));
  expect(
    screen.getByRole('heading', { name: 'How to Play' }),
  ).toBeInTheDocument();

  await user.keyboard('{Escape}');
  expect(
    screen.getByRole('heading', { name: 'Crumb Tray' }),
  ).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /^start$/i })).toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: /^start$/i }));
  expect(
    screen.getByRole('heading', { name: 'How to Play' }),
  ).toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: /skip/i }));
  expect(
    screen.getByRole('heading', { name: 'Crumb Tray' }),
  ).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /^start$/i })).toBeNull();
  expect(screen.queryByRole('button', { name: /not now/i })).toBeNull();
});
