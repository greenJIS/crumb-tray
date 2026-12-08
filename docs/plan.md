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
| D4 | three.js through `@react-three/fiber` | React-friendly, large ecosystem, matches `pointscape-3d`. |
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
- **Hard to tap the right cell in a tilted view.** Impact: frustration. Response: an output-only orthographic view tilted
  25 degrees (`TILT_RAD`), aligned under the squashed flat `Board` (`overlay`), hover and drag preview, and `?flat=1`.
- **Double tap and long press fight scrolling.** Impact: missed inputs. Response: `touch-action: none` on the flat grid
  (the canvas has `pointer-events: none`), a mode toggle, settings.
- **Looks too close to the original.** Impact: IP. Response: own art, names, palette and sounds, with a checklist in
  `ASSETS.md`.
- **Colour regions hard to tell apart.** Impact: accessibility. Response: measured contrast tests (`contrast.test.ts`),
  per-region CSS-gradient patterns (`REGION_PATTERN`, FR-43) with `cocoa-deep` ink on `empty` and `crumb` cells (on by
  default, so no close-colour pair shares a shape), plus the region name in cell labels.

## 6. Delivery phases

1. **Documents.** `plan.md`, `srs.md`, `ui-plan.md`. Approved by the owner before code.
2. **Engine.** Types, rules, solver, human techniques, generator, worker, tests. No UI.
3. **Flat playable.** State, storage, a 2D debug board, settings, undo, hints, lives. Full rules playable.
4. **3D scene.** Output-only tray, dough, cookies, crumbs, sprinkles, orthographic camera, diff-based animation.
5. **Polish.** Win and fail flows; **5a** accessibility pass (complete: live region, measured contrast, focus colour,
   cell-label cues, canvas `aria-hidden`); **5b** tutorial (complete: 4x4 guided tray, Home offer, Settings replay,
   `crumbtray:tutorial:v1`); **5c** colourblind patterns (complete: 16 CSS-gradient patterns on `empty` and `crumb`
   cells, default-on `colourblindPatterns` switch); **5d** tray zoom and pan (complete: `trayLayout` zoom scaling,
   `TrayViewControls` toolbar, `scrollAfterZoom`, single-pointer `Move` mode); **5e** sound and vibration (complete: Web
   Audio synthesis, Vibration API haptics, `useGameFeedback`, Settings `Sound` tab); **5f** themes (complete: `system`/
   `light`/`dark` via `<meta name="color-scheme">` and `light-dark()`, semantic UI tokens, evening 3D lighting and
   walnut tray, Settings `Look` tab); **5g** performance pass (complete: `high`/`low` graphics quality, Low shadow
   removal and geometry reduction, memoized scene subtrees, active-tween `createFrameBudget` auto-drop to Low).
6. **Release.** Complete: static build (`dist/`), `VITE_BASE` hosting support (`/` and `/repo/`), GitHub Pages deploy
   workflow (`.github/workflows/deploy.yml`), `README.md`, and `ASSETS.md`.

### Phase 4 bundle baseline and deferrals

- **Baseline and bundle gate (Task 1, commit `0677c3d`):** initial JS before 3D scene code (`index-Bxhus7IF.js`) was
  `96.42 kB` gzip (`level 9`, `1 kB = 1000 bytes`). Post-scene initial JS is `98.87 kB` gzip (`limit: 450 kB`, N-5)
  and the lazy scene chunk (`TrayScene-*.js`) is `245.29 kB` gzip (`estimate: 250 kB`).
- **Deferred from Phase 4 (per SRS section 15 item 1):**
  - **FR-36 (subset):** persisted reduce-motion, left-handed layout, and player name settings (OS `prefers-reduced-motion`
    is honoured).
  - **Rules & in-game tutorial entry:** the Rules sheet, the "How to play" card, the HUD Rules button, and an
    in-game tutorial entry (FR-34 is scoped to the Home offer, skip, and Replay from Home Settings).
  - *(Phase 5g baseline note: zoom 1 overlay hit heights on a 328 px root are 39.9 px at 5x5–6x6, 36.3 px at 7x7,
    32.3 px at 8x8, 29.1 px at 9x9, and 29.0 px at 10x10+; two 1.25x zoom taps reach >= 44 px on all sizes; initial JS
    is `104.41 kB` gzip and lazy scene chunk is `246.04 kB` gzip.)*

Deferred beyond v1: special levels (blocked cells, locked cells), daily puzzle, share cards.

## 7. Planned structure

```text
src/
  engine/      pure TS: types, rules, solver, techniques, generator, worker client
  game/        actions, undo, hints, lives, serialization
  store/       Zustand stores: view, game, settings, stats
  storage/     versioned localStorage envelopes
  scene/       output-only 3D: TrayScene, model/ (layout, camera, diffs, timelines), render/ (meshes)
  components/  HUD, modals, screens
  lib/         sound, haptics, time formatting
  hooks/       keyboard, timer, reduced motion
```

## 8. Testing approach

- Engine tests loop over fixed seeds: valid solution, exactly one solution, same seed gives the same puzzle.
- Technique tests use small hand-built boards.
- Game tests cover placement, auto-crumbs, lives, undo, hint, save and load.
- Scene tests cover pure layout, camera fit, cell diffs, scatter, and timelines plus lazy/fallback/overlay mounting
  via stubs; pixels are not tested in jsdom.
- Manual checks follow `ui-plan.md`.
