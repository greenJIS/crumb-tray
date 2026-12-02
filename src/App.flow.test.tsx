import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  type GeneratedPuzzle,
  generatePuzzle,
  type TierId,
} from './engine/index.ts';
import { DEFAULT_SETTINGS } from './game/settings.ts';
import { emptyStats } from './game/stats.ts';
import { solutionCells, wrongCell } from './game/testing.ts';
import { STORAGE_KEYS } from './storage/envelope.ts';
import {
  type EngineClient,
  getEngineClient,
  setEngineClient,
} from './store/engineClient.ts';
import { resetGameStoreForTests, useGameStore } from './store/gameStore.ts';
import { useSettingsStore } from './store/settingsStore.ts';
import { useStatsStore } from './store/statsStore.ts';
import { resetTutorialStoreForTests } from './store/tutorialStore.ts';
import { TUTORIAL_STEPS } from './tutorial/steps.ts';
import App from './App.tsx';

const initialClient = getEngineClient();
const cache = new Map<string, GeneratedPuzzle>();

function cachedPuzzle(tier: TierId, n: number): GeneratedPuzzle {
  const key = `${tier}:${n}`;
  let hit = cache.get(key);
  if (hit === undefined) {
    hit = generatePuzzle(tier, n);
    cache.set(key, hit);
  }
  return hit;
}

function createFakeClient(): EngineClient {
  return {
    generate: (tier, n) => Promise.resolve(cachedPuzzle(tier, n)),
  };
}

beforeEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
  resetGameStoreForTests();
  resetTutorialStoreForTests();
  useSettingsStore.setState({ settings: { ...DEFAULT_SETTINGS } });
  useStatsStore.setState({ stats: emptyStats() });
  setEngineClient(createFakeClient());
});

afterEach(() => {
  setEngineClient(initialClient);
});

describe('App full flow', () => {
  it('starts Easy from Home, solves via keyboard Enter, wins, and Next puzzle loads level 1', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: /easy/i }));

    const grid = await screen.findByRole('grid');
    const game = useGameStore.getState().game;
    expect(game).not.toBeNull();
    if (game === null) return;
    expect(game.level).toBe(0);

    const cells = within(grid).getAllByRole('gridcell');
    for (const idx of solutionCells(game.puzzle)) {
      cells[idx].focus();
      await user.keyboard('{Enter}');
    }

    const winDialog = await screen.findByRole('dialog');
    expect(
      within(winDialog).getByRole('button', { name: /next puzzle/i }),
    ).toBeInTheDocument();

    await user.click(
      within(winDialog).getByRole('button', { name: /next puzzle/i }),
    );

    const nextGrid = await screen.findByRole('grid');
    expect(nextGrid).toBeInTheDocument();
    expect(useGameStore.getState().game?.level).toBe(1);
    expect(useGameStore.getState().game?.status).toBe('playing');
  });

  it('restores a half-played game on reload simulation via Continue card', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<App />);

    await user.click(screen.getByRole('button', { name: /easy/i }));
    const grid = await screen.findByRole('grid');
    const game = useGameStore.getState().game;
    expect(game).not.toBeNull();
    if (game === null) return;

    const firstCell = within(grid).getAllByRole('gridcell')[0];
    firstCell.focus();
    await user.keyboard(' ');
    expect(useGameStore.getState().game?.cells[0]).toBe('crumb');

    unmount();
    resetGameStoreForTests();

    render(<App />);

    const continueBtn = await screen.findByRole('button', {
      name: /continue/i,
    });
    const card = continueBtn.closest('section');
    expect(card).not.toBeNull();
    if (card !== null) {
      expect(
        within(card).getByText(`${game.puzzle.size}x${game.puzzle.size}`),
      ).toBeInTheDocument();
    }

    await user.click(continueBtn);
    const resumedGrid = await screen.findByRole('grid');
    expect(within(resumedGrid).getAllByRole('gridcell')[0]).toHaveAttribute(
      'data-state',
      'crumb',
    );
  });

  it('loses a life and locks the cell when placing a wrong cookie', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: /easy/i }));
    const grid = await screen.findByRole('grid');
    const game = useGameStore.getState().game;
    expect(game).not.toBeNull();
    if (game === null) return;

    const target = wrongCell(game.puzzle, 0);
    const cells = within(grid).getAllByRole('gridcell');
    cells[target].focus();
    await user.keyboard('{Enter}');

    expect(screen.getByLabelText('Lives: 2 of 3')).toBeInTheDocument();
    expect(cells[target]).toHaveAttribute('data-state', 'locked');
    expect(cells[target]).toHaveAccessibleName(/locked crumb, conflict$/);

    // Locked cell cannot be placed on again
    await user.keyboard('{Enter}');
    expect(screen.getByLabelText('Lives: 2 of 3')).toBeInTheDocument();
  });

  it('replays tutorial from Home Settings with Done and Skip at step 3 without altering saved game or stats', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: /easy/i }));
    const grid = await screen.findByRole('grid');
    const firstCell = within(grid).getAllByRole('gridcell')[0];
    firstCell.focus();
    await user.keyboard(' ');

    await user.click(screen.getByRole('button', { name: /home/i }));
    expect(
      await screen.findByRole('button', { name: /continue/i }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^start$/i })).toBeNull();

    const gameBefore = structuredClone(useGameStore.getState().game);
    const statsBefore = structuredClone(useStatsStore.getState().stats);
    const rawGameBefore = localStorage.getItem(STORAGE_KEYS.game);
    const rawStatsBefore = localStorage.getItem(STORAGE_KEYS.stats);
    expect(gameBefore).not.toBeNull();
    expect(rawGameBefore).not.toBeNull();

    // Replay all 6 inputs and Done
    await user.click(screen.getByRole('button', { name: /settings/i }));
    await user.click(screen.getByRole('button', { name: /replay tutorial/i }));
    expect(
      screen.getByRole('heading', { name: 'How to Play' }),
    ).toBeInTheDocument();

    for (const step of TUTORIAL_STEPS) {
      if (step.allow === null) break;
      const cells = screen.getAllByRole('gridcell');
      cells[step.allow.cell].focus();
      await user.keyboard(step.allow.action === 'cookie' ? '{Enter}' : ' ');
    }

    await user.click(screen.getByRole('button', { name: /done/i }));
    expect(
      screen.getByRole('heading', { name: 'Crumb Tray' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /continue/i }),
    ).toBeInTheDocument();
    expect(useGameStore.getState().game).toEqual(gameBefore);
    expect(useStatsStore.getState().stats).toEqual(statsBefore);
    expect(localStorage.getItem(STORAGE_KEYS.game)).toBe(rawGameBefore);
    expect(localStorage.getItem(STORAGE_KEYS.stats)).toBe(rawStatsBefore);

    // Repeat with Skip at step 3
    await user.click(screen.getByRole('button', { name: /settings/i }));
    await user.click(screen.getByRole('button', { name: /replay tutorial/i }));
    for (let i = 0; i < 2; i++) {
      const step = TUTORIAL_STEPS[i];
      if (step.allow === null) break;
      const cells = screen.getAllByRole('gridcell');
      cells[step.allow.cell].focus();
      await user.keyboard(step.allow.action === 'cookie' ? '{Enter}' : ' ');
    }
    expect(screen.getByRole('status')).toHaveTextContent(
      TUTORIAL_STEPS[2].text,
    );

    await user.click(screen.getByRole('button', { name: /skip/i }));
    expect(
      screen.getByRole('heading', { name: 'Crumb Tray' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /continue/i }),
    ).toBeInTheDocument();
    expect(useGameStore.getState().game).toEqual(gameBefore);
    expect(useStatsStore.getState().stats).toEqual(statsBefore);
    expect(localStorage.getItem(STORAGE_KEYS.game)).toBe(rawGameBefore);
    expect(localStorage.getItem(STORAGE_KEYS.stats)).toBe(rawStatsBefore);
  });
});
