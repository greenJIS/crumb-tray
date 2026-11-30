# Crumb Tray – Plan

Reasoning, research and decisions behind `srs.md`. The SRS wins if they disagree.

## 1. Idea

Petdoku (a Queens-style puzzle) asks for one pet per row, column and colour region with no two touching. Crumb Tray
keeps those rules and re-skins them: the board is a baking tray, the pieces are cookies, and the "not here" marks are
crumbs. The name and the theme tie the two marks together. A crumb is what a cookie leaves behind where it is not.

## 2. Research summary

Source: the owner's `offline-games-index.md` and the dump signatures (method bodies are not available). Only
mechanics are taken. No code, level data, art or text.

### 2.1 Petdoku (entry 154)

- Cell states: empty, mark, pet, and a locked mark for wrong pets.
- Two actions (mark and place) with a toggle. Double tap or long press places. Drag paints marks.
- Three lives. A wrong pet costs a life and becomes a locked mark.
- Undo with per-drag groups. Hints from a human-technique solver with explanations. A free hint every 4 solved levels.
- Auto-fill marks for row, column, neighbours and optionally the region.
- Five difficulty tiers. Levels are seeded and graded by the hardest technique needed. Boards are square, up to 12.
- Rules panel with three rules, a short tutorial, a hidden timer, saved state, colourblind symbols.
- Ads, rewarded refills and A/B flags are everywhere. We drop all of them.

### 2.2 Shikaku (entry 158)

- A different puzzle: split a grid into rectangles that each hold one number equal to their area.
- It copies Petdoku's framework: same difficulty curve constants, same hint cadence, tutorial, undo and save design.
- UI ideas worth borrowing: a live size pill during a drag, replace-on-redraw, per-region colour toggle, multi-step
  hint explanations, and special levels (gaps, locked clues, mystery clues) that appear on a schedule.
- Not borrowed: rectangle rules, multi-touch edge dragging.

### 2.3 What this means

The "logic" is Petdoku's. Shikaku shapes the feel: live feedback while dragging, explained hints, and the idea of
special levels as a later phase.

## 3. Decisions

| Id | Decision | Why |
| --- | --- | --- |
| D1 | Own level generator and solver, no original levels | IP safety. The level files are opaque. |
| D2 | Difficulty graded by technique, not size | Matches the original and the sibling `coodoku` approach. |
| D3 | Size range per tier (5x5 to 16x16), endless levels, no level page | Owner decision. 9x9+ needs phone zoom. |
| D4 | three.js through `@react-three/fiber` and `drei` | React-friendly, large ecosystem, matches `pointscape-3d`. |
| D5 | Fixed tilted camera, no orbit | The player always sees the whole board. |
| D6 | Rules in pure TypeScript, scene reads state | Testable without a GPU. A 2D fallback is cheap. |
| D7 | Zustand for state | Small, used by sibling games. |
| D8 | Procedural audio | No files, small bundle, matches `coodoku`. |
| D9 | Render on demand (`frameloop="demand"`) | Saves battery. A static board should cost nothing. |
| D10 | No ads, accounts, or telemetry | Offline and private. |

Open questions and assumptions are listed in `srs.md` section 2.

## 4. Tier plan (sizes are the owner's; techniques proposed, tune with the generator)

| Tier | Sizes | Hardest technique allowed |
| --- | --- | --- |
| Easy | 5x5 to 6x6 | Only cell in region or line, propagation |
| Medium | 7x7 to 8x8 | Plus locked region and line pairs, adjacent blocking |
| Hard | 9x9 to 10x10 | Plus subsets of 2 |
| Expert | 11x11 to 12x12 | Plus subsets of 3 and chains |
| Master | 13x13 to 16x16 | Needs one deeper deduction. Counted at most twice |

## 5. Risks

- **Generator is slow or unreliable at 11x11 to 16x16.** Impact: long waits on Expert and Master. Response: an
  attempt budget with deterministic retries (FR-31), prefetching, and a pre-vetted seed bank (FR-33b).
- **3D hurts performance on low-end phones.** Impact: bad first impression. Response: render on demand, Low quality
  mode, instanced meshes, the N-7 fallback.
- **Hard to tap the right cell in a tilted view.** Impact: frustration. Response: large hit areas, a mild camera tilt,
  hover and press preview.
- **Double tap and long press fight scrolling.** Impact: missed inputs. Response: `touch-action: none` on the canvas,
  a mode toggle, settings.
- **Looks too close to the original.** Impact: IP. Response: own art, names, palette and sounds, with a checklist in
  `ASSETS.md`.
- **Colour regions hard to tell apart.** Impact: accessibility. Response: patterns (FR-43) and contrast tests.

## 6. Delivery phases

1. **Documents.** `plan.md`, `srs.md`, `ui-plan.md`. Approved by the owner before code.
2. **Engine.** Types, rules, solver, human techniques, generator, worker, tests. No UI.
3. **Flat playable.** State, storage, a 2D debug board, settings, undo, hints, lives. Full rules playable.
4. **3D scene.** Tray, cookies, crumbs, camera, pointer picking, animation.
5. **Polish.** Tutorial, sound, themes, win and fail flows, accessibility pass, performance pass.
6. **Release.** Static build, base path for hosting, README, `ASSETS.md`.

Deferred beyond v1: special levels (blocked cells, locked cells), daily puzzle, share cards.

## 7. Planned structure

```text
src/
  engine/      pure TS: types, rules, solver, techniques, generator, worker client
  game/        actions, undo, hints, lives, serialization
  store/       Zustand stores: view, game, settings, stats
  storage/     versioned localStorage envelopes
  scene/       three.js components: Tray, Cookie, Crumb, camera, picking
  components/  HUD, modals, screens
  lib/         sound, haptics, time formatting
  hooks/       keyboard, timer, reduced motion
```

## 8. Testing approach

- Engine tests loop over fixed seeds: valid solution, exactly one solution, same seed gives the same puzzle.
- Technique tests use small hand-built boards.
- Game tests cover placement, auto-crumbs, lives, undo, hint, save and load.
- Scene tests only check that components mount and that picking maps screen points to cells. Pixels are not tested.
- Manual checks follow `ui-plan.md`.
