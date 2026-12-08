import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { type GeneratedPuzzle, generatePuzzle } from './engine/index.ts';
import { DEFAULT_SETTINGS } from './game/settings.ts';
import { emptyStats } from './game/stats.ts';
import {
  type EngineClient,
  getEngineClient,
  setEngineClient,
} from './store/engineClient.ts';
import { resetGameStoreForTests } from './store/gameStore.ts';
import { useSettingsStore } from './store/settingsStore.ts';
import { useStatsStore } from './store/statsStore.ts';
import { resetTutorialStoreForTests } from './store/tutorialStore.ts';
import { TUTORIAL_STEPS } from './tutorial/steps.ts';
import App from './App.tsx';

const initialClient = getEngineClient();

beforeEach(() => {
  localStorage.clear();
  resetGameStoreForTests();
  resetTutorialStoreForTests();
  useSettingsStore.setState({ settings: { ...DEFAULT_SETTINGS } });
  useStatsStore.setState({ stats: emptyStats() });
  setEngineClient(initialClient);
});

afterEach(() => {
  setEngineClient(initialClient);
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

it('shows LoadingScreen while a level is loading and hides it cleanly once ready', async () => {
  const user = userEvent.setup();
  let resolvePuzzle!: (value: GeneratedPuzzle) => void;
  const pending = new Promise<GeneratedPuzzle>((res) => {
    resolvePuzzle = res;
  });
  const client: EngineClient = {
    generate: () => pending,
  };
  setEngineClient(client);

  render(<App />);
  await user.click(screen.getByRole('button', { name: /easy/i }));

  const loadingScreen = screen.getByTestId('loading-screen');
  expect(loadingScreen).toHaveAttribute('data-open', 'true');
  expect(loadingScreen).toHaveClass('bg-cookie-wallpaper');
  expect(loadingScreen).toHaveTextContent(/easy · #1/i);
  expect(loadingScreen).toHaveTextContent(/baking/i);

  await act(async () => {
    resolvePuzzle(generatePuzzle('easy', 0));
  });

  expect(screen.getByRole('grid')).toBeInTheDocument();
  expect(loadingScreen).toHaveAttribute('data-open', 'false');
  expect(loadingScreen).toHaveAttribute('aria-hidden', 'true');
});

it('includes a themed pre-React boot loading screen inside index.html', () => {
  const html = readFileSync(resolve(process.cwd(), 'index.html'), 'utf8');
  expect(html).toContain('Warming the bakery');
  expect(html).toContain('Crumb Tray');
  expect(html).toContain('data:image/svg+xml');
});
