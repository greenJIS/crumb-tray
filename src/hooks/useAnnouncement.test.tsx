import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { generatePuzzle } from '../engine/index.ts';
import { paintCrumbs, placeCookie, toggleCrumb } from '../game/actions.ts';
import { newGame, resetGame } from '../game/core.ts';
import { type Hint, requestHint } from '../game/hints.ts';
import type { ActionSettings } from '../game/settings.ts';
import { easyGame, solutionCells, wrongCell } from '../game/testing.ts';
import type { GameState } from '../game/types.ts';
import { hintText } from '../lib/text.ts';
import { useAnnouncement } from './useAnnouncement.ts';

const AUTO_OFF: ActionSettings = {
  autoCrumbs: false,
  autoCrumbsRegion: false,
};

function rowCol(cell: number, size: number): string {
  return `row ${Math.floor(cell / size) + 1}, column ${(cell % size) + 1}`;
}

interface Props {
  game: GameState | null;
  hint: Hint | null;
}

describe('useAnnouncement', () => {
  it('starts empty with id 0, announces cookie, crumb, paint, and ignores ticks', () => {
    const start = easyGame();
    const sol = solutionCells(start.puzzle);

    const { result, rerender } = renderHook(
      ({ game, hint }: Props) => useAnnouncement(game, hint),
      { initialProps: { game: start, hint: null } },
    );

    expect(result.current).toEqual({ text: '', id: 0 });

    const placed = placeCookie(start, sol[0], AUTO_OFF).state;
    rerender({ game: placed, hint: null });
    expect(result.current).toEqual({
      text: `Cookie placed, ${rowCol(sol[0], start.puzzle.size)}.`,
      id: 1,
    });

    const ticked: GameState = { ...placed, elapsedMs: 500 };
    rerender({ game: ticked, hint: null });
    expect(result.current).toEqual({
      text: `Cookie placed, ${rowCol(sol[0], start.puzzle.size)}.`,
      id: 1,
    });

    const crumbed = toggleCrumb(ticked, sol[1]);
    rerender({ game: crumbed, hint: null });
    expect(result.current).toEqual({
      text: `Crumb added, ${rowCol(sol[1], start.puzzle.size)}.`,
      id: 2,
    });

    const painted = paintCrumbs(crumbed, [sol[2], sol[3], sol[4]], true);
    rerender({ game: painted, hint: null });
    expect(result.current).toEqual({
      text: '3 crumbs added.',
      id: 3,
    });

    const removed = placeCookie(painted, sol[0], AUTO_OFF).state;
    rerender({ game: removed, hint: null });
    expect(result.current).toEqual({
      text: `Cookie removed, ${rowCol(sol[0], start.puzzle.size)}.`,
      id: 4,
    });
  });

  it('announces a hint after a wrong cookie and ignores retry and puzzle switch', () => {
    const start = easyGame();
    const bad = wrongCell(start.puzzle, 0);
    const initialProps: Props = { game: start, hint: null };

    const { result, rerender } = renderHook(
      ({ game, hint }: Props) => useAnnouncement(game, hint),
      { initialProps },
    );

    const wrong = placeCookie(start, bad, AUTO_OFF).state;
    rerender({ game: wrong, hint: null });
    expect(result.current).toEqual({
      text: `Wrong cookie, ${rowCol(bad, start.puzzle.size)}. 2 lives left.`,
      id: 1,
    });

    const hint = requestHint(wrong);
    expect(hint).not.toBeNull();
    if (hint === null) return;

    rerender({ game: wrong, hint });
    expect(result.current).toEqual({
      text: `Hint: ${hintText(hint, start.puzzle.size)}`,
      id: 2,
    });

    const repeatedHint: Hint = { ...hint };
    rerender({ game: wrong, hint: repeatedHint });
    expect(result.current).toEqual({
      text: `Hint: ${hintText(hint, start.puzzle.size)}`,
      id: 3,
    });

    const retried = resetGame(wrong);
    rerender({ game: retried, hint: null });
    expect(result.current).toEqual({
      text: `Hint: ${hintText(hint, start.puzzle.size)}`,
      id: 3,
    });

    const switched = newGame(generatePuzzle('easy', 1));
    rerender({ game: switched, hint: null });
    expect(result.current).toEqual({
      text: `Hint: ${hintText(hint, start.puzzle.size)}`,
      id: 3,
    });
  });

  it('handles null initial game transitioning to a loaded game without announcing', () => {
    const start = easyGame();
    const initialProps: Props = { game: null, hint: null };
    const { result, rerender } = renderHook(
      ({ game, hint }: Props) => useAnnouncement(game, hint),
      { initialProps },
    );

    expect(result.current).toEqual({ text: '', id: 0 });

    rerender({ game: start, hint: null });
    expect(result.current).toEqual({ text: '', id: 0 });
  });
});
