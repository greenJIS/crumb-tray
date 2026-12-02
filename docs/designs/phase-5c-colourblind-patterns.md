# Phase 5c: Colourblind patterns

- **Author:** greenJIS
- **Status:** Approved (Stage 1 mock passed at 32x29 px; all 8 shapes distinct on light/dark dough)
- **Date:** 2026-12-02

## Overview

Sighted players tell regions apart by colour. Slice 5a measured the contrast of every text and mark, but it could not
satisfy the rule in N-8 that no information may rest on colour alone, because the region identity itself is a colour.
This design adds a second cue: each of the 16 region styles gets a line pattern (stripes, checks, rings) drawn as the
background image of every cell button of that region. A setting called Colourblind patterns turns the patterns on or
off. It is on by default.

Patterns are drawn by the flat `Cell` button, which exists in both view modes (`overlay`, the default 3D view, and
`full`, the 2D fallback and the tutorial). Nothing is drawn inside the 3D scene.

Phase 5 is split into slices. 5a (accessibility pass) and 5b (tutorial) are done. This is slice 5c, the first of two
designs that follow them. The second, slice 5d (`phase-5d-zoom-and-pan.md`), covers pan and zoom for the 44 px touch
target rule (FR-12). Sound, dark theme, left-handed layout, persisted reduce-motion and quality settings, and the phone
frame-rate proof are deferred to later phases and are not designed here.

## Terms

- **Region:** a group of cells of one colour. A tray of size N has N regions, numbered 0 to N-1. The largest tray is
  16x16, so 16 region styles exist and at most 256 cells are drawn.
- **Overlay view:** the default. The 3D tray is drawn by three.js and a transparent 2D grid of buttons sits on top of
  it. The grid is squashed vertically by `SQUASH` (cosine of 25 degrees, about 0.906, defined in
  `src/scene/model/constants.ts`) to match the tilted tray, so it carries no cell colour of its own.
- **Full view:** the 2D board that draws its own cell colours (`REGION_BG`). Used when WebGL is missing, with `?flat=1`,
  and in the tutorial.
- **Marks:** the crumb (a small dot, "not here"), the cookie, and the lock (a locked crumb left by a wrong cookie). In
  full view they are child spans of `Cell`. In overlay view they are 3D objects under the grid, and `Cell` draws no
  mark.
- **Pattern ink:** the colour of the pattern lines.
- **Close pair:** two regions whose colours fall below a distance of 15 under at least one of three colour-vision
  simulations (Problem item 2).
- **FR-43, N-8, FR-36:** requirement ids in `docs/srs.md`. N-8: "no information by colour alone (FR-43)". FR-43: "Each
  region has a distinct colour and a distinct pattern or symbol." FR-36 lists the persisted settings, including
  colourblind patterns.

## The Problem

1. **Colour is the only region cue.** `Cell` sets a background colour class (`REGION_BG`, `Cell.tsx`) in full view and
   draws no colour in overlay view; the colour comes from the 3D dough. The cell label does say the region name, which
   helps screen-reader users but not sighted players with colour-vision deficiency.
2. **Many region colours merge for those players.** A one-off simulation (`scripts/colour-pairs.ts`, added by this
   design) runs the 16 colours in `REGION_HEX` through the Machado 2009 transforms for protanopia (red-blind),
   deuteranopia (green-blind) and tritanopia (blue-blind) at full severity, and measures CIE76 colour distance
   (a perceptual colour difference). It finds 18 of the 120 colour pairs below a distance of 10 and 40 below 15, so 14
   of the 16 regions are in at least one close pair. The worst pairs are regions 4 and 7 (blue and lavender, distance
   0.2 under tritanopia), 6 and 11, 0 and 5, 8 and 13, and 2 and 10. `ui-plan.md` has a neighbouring-region rule that
   keeps adjacent regions far apart in the layout, but nothing in the code enforces it for colours.
3. **FR-43 is unmet.** It requires a distinct pattern or symbol per region. Phase 4 and 5a deferred it because the
   overlay grid draws no colour and the tray is tilted.

## Goals

- Every region style has a distinct pattern that shows in both overlay and full view, and no two regions of a close
  pair share a pattern shape.
- The setting is on by default, so players who need patterns get them without finding Settings.
- The pattern lines keep a contrast ratio of at least 3 to 1 against all 16 flat region colours (measured minimum 6.5 to
  1 for the ink in Decision 5). A test enforces it. This is a guard on the flat colours; the overlay view is checked by
  eye (Risks).
- The cookie and the lock are never covered by pattern lines, and the hint ring, conflict ring and focus outline paint
  over the pattern.
- No new dependency, no image files, and initial JavaScript grows by less than 1 kB over the 100.82 kB recorded in
  `CLAUDE.md`. The bundle gate checks it.

## Non-Goals

- Patterns inside the 3D scene or the dough texture. The overlay grid sits exactly over the tray, so cell-level patterns
  stay aligned without scene changes.
- An automatic mode driven by a table of close colour pairs, or by `prefers-contrast`. 14 of the 16 regions are in a
  close pair, so a table-driven mode would be on for almost every tray, and `prefers-contrast: more` is a weak proxy for
  colour-vision deficiency (most affected players never set it). A plain default-on setting is simpler and serves them
  (Decision 2).
- A first-run prompt or Home chip that points to the setting. Because the setting is on by default, discoverability
  matters only for players who want patterns off (see Risks).
- Changing region colours.
- A new storage key or a settings version bump.

## Open Questions

- **Legibility at small cells.** The smallest cell is 32 px wide and about 29 px tall in overlay view
  (32 x 0.906 = 29). Whether eight shapes stay distinguishable there is checked by a rendered mock in build stage 1. The
  line widths matter less than they first seemed: Decision 3 gives each close pair a different shape, so the thin and
  thick weights only separate regions whose colours are already far apart. If two shapes cannot be told apart in the
  mock, replace one with a spare shape (wide stripes at 22.5 degrees) and re-run the shape check of Decision 3.

## Critical User Journeys

### CUJ 1: Player with colour-vision deficiency plays with the defaults

- **Given**: A new player starts a game in overlay view. Two neighbouring regions look alike to them.
- **When**: The player plays.
- **Then**: Every empty or crumb cell shows its region's pattern over the tray, so the two regions differ by shape.

### CUJ 2: Player who does not want patterns turns them off

- **Given**: A game is in progress and patterns are shown.
- **When**: The player opens Settings, turns Colourblind patterns Off, and closes the dialog.
- **Then**: The board looks as it did before this change. The setting is still off after a reload.

### CUJ 3: Player marks cells

- **Given**: Patterns are on and a cell is empty.
- **When**: The player places a crumb, then a cookie.
- **Then**: The crumb cell keeps its pattern. The cookie cell (and a locked cell) shows no pattern, so the cookie and
  the lock are not crossed by lines.

## Decisions

Decisions 1, 2, 4, 6 and 7 are settled. Decisions 3 and 5 are provisional until build stage 1 (the rendered mock)
passes. The SRS and document edits below also need the owner's sign-off before they are made.

1. **Patterns are the background image of the `Cell` button, not a child element and not part of the scene.** `Cell`
   gets a `patterned` boolean prop. When it is true and the cell state is `empty` or `crumb`, `Cell` adds the class
   `REGION_PATTERN[region]` to the button. A background image on the button needs no extra element, and it paints below
   the button's inset box-shadow rings (hint, conflict), its outline (focus) and its child marks, so all of them stay on
   top. In overlay view the button has no colour, so the lines sit directly over the 3D dough. The cookie and the lock
   states get no pattern, because in overlay view they are 3D objects that a DOM background would paint over, and in
   full view they are large marks. A crumb is small, so the pattern stays under it; the manual check covers it.
2. **The setting is `colourblindPatterns: boolean`, default `true`.** It is a switch in the Play tab like the other four
   (Decision 8). This replaces the three-way Auto idea and the brief's table-driven mode (see Non-Goals).
   `prefers-contrast` is not read, so there is no hook and no media query. Default on changes the look for every
   player; the switch restores the old look.
3. **Sixteen patterns from eight shapes and two line weights, assigned so close pairs never share a shape.** Shapes
   (index: description): 0 horizontal stripes, 1 vertical stripes, 2 diagonal stripes at 45 degrees, 3 diagonal stripes
   at -45 degrees, 4 crosshatch, 5 checks, 6 grid (plaid), 7 concentric rings. No solid dots, so a pattern cannot be
   mistaken for a crumb. A search over every assignment of shapes to regions (each shape used twice) found one where
   none of the 40 close pairs shares a shape. The table below is that assignment. Weight is thin for the first region
   of a shape and thick for the second. The squash makes rings look like ellipses and shifts diagonal angles slightly;
   build stage 1 checks that shapes stay distinct under it.

   | Region | Shape | Weight | Region | Shape | Weight |
   | ------ | ----- | ------ | ------ | ----- | ------ |
   | 0      | 0     | thin   | 8      | 4     | thin   |
   | 1      | 0     | thick  | 9      | 5     | thin   |
   | 2      | 1     | thin   | 10     | 4     | thick  |
   | 3      | 2     | thin   | 11     | 6     | thin   |
   | 4      | 1     | thick  | 12     | 5     | thick  |
   | 5      | 2     | thick  | 13     | 7     | thin   |
   | 6      | 3     | thin   | 14     | 6     | thick  |
   | 7      | 3     | thick  | 15     | 7     | thick  |

4. **Patterns are plain CSS gradients named by Tailwind utilities.** Eight shape utilities (`pattern-h`, `pattern-v`,
   `pattern-d1`, `pattern-d2`, `pattern-cross`, `pattern-check`, `pattern-grid`, `pattern-ring`) and two weight
   utilities (`pattern-thin`, `pattern-thick`) are `@utility` blocks in `src/index.css`. A weight utility sets two
   custom properties, `--pw` (line width) and `--pc` (check size); a shape utility reads them. The array
   `REGION_PATTERN` in `regionStyles.ts` maps a region to its two class names (for example `'pattern-h pattern-thin'`),
   next to `REGION_BG`. The exact gradients are in the Detailed Implementation Plan. No SVG files, no inline styles, no
   `tailwind.config.ts`.
5. **Pattern ink is the existing `cocoa-deep` token (`#3d2410`).** Its measured contrast against the 16 flat region
   colours is 6.5 to 1 at worst (region 1) and 12.1 to 1 at best. A test compares the flat hex values only: it does not
   blend the ink with the dough or the lighting, so it guards the colours but does not prove legibility over the 3D
   dough. Line widths are 1 px (thin) and 2 px (thick). The manual overlay check carries the real weight.
6. **Storage stays at version 1.** `parseSettings` fills each field with its default when the stored record lacks it or
   holds a bad value, so older records load with `colourblindPatterns: true`. A build from before this change ignores
   the new field and drops it on its next save. That loses the setting on rollback and nothing else.
7. **Screens read the setting directly.** `GameScreen` and `TutorialScreen` read
   `useSettingsStore((s) => s.settings.colourblindPatterns)` and pass it to `Board` as `patterned`. The pure
   `src/game/` code is unchanged beyond the new field. The tutorial code under `src/tutorial/` is untouched, and the
   tutorial isolation rule (tutorial code never imports `src/store/`, enforced in `eslint.config.js`) does not apply to
   `TutorialScreen`, which sits outside that directory.
8. **The setting is a switch in the Play tab** of the Settings dialog, added to the existing `TOGGLE_ITEMS` list with
   the label Colourblind patterns. No new tab, no new component.

### SRS and document change list (needs owner sign-off)

- `docs/srs.md` FR-43: Replace the second and third sentences with "Patterns are shown when the colourblind patterns
  setting is on (the default)." (srs.md lines 152 to 154).
- `docs/srs.md` FR-36: Say `colourblind patterns` is an on/off setting, default on.
- `docs/srs.md` N-8: no change needed ("FR-43" is cited, not described as deferred).
- `docs/ui-plan.md` section 1 (lines 22 to 24) and section 3: Update section 1's legacy pattern sentence (`dots`,
  `waves`, close-pair auto mode) to match Decisions 2 and 3, and in section 3 list the 16 patterns as the table in
  Decision 3 plus the "when" rule (on by default; empty and crumb cells only).
- `docs/plan.md`: Move FR-43 out of the deferral list (lines 80 and 102 to 103). Mark Phase 5c patterns complete when
  built.
- `CLAUDE.md`: Status line (line 13), the hooks list is unchanged, the "FR-43 patterns still deferred" text (line 132)
  and the deferral list, and a note that region pattern ink is `cocoa-deep`.

## Technical Plan (Proposed Architecture)

```text
settings.colourblindPatterns ──> GameScreen / TutorialScreen ──> Board (patterned) ──> Cell
                                                                                          │
REGION_PATTERN[region] ── class names ──> button className (only if state is empty or crumb)
pattern-* utilities live in src/index.css and use --color-cocoa-deep
```

**Settings.** `Settings` gains `colourblindPatterns: boolean`. `DEFAULT_SETTINGS.colourblindPatterns` is `true`.
`parseSettings` reads it with the same boolean pattern as `showTimer` and the default as fallback.

**Cell.** `Cell` takes `patterned?: boolean` (default false). The button's class list gains `REGION_PATTERN[region]`
when `patterned` is true and `state` is `'empty'` or `'crumb'`. No new element. In full view the cell already has a
colour class, `bg-region-N`, which sets `background-color`; the pattern sets `background-image`, so both apply. Hint,
conflict and drag styling are unchanged. The cell's accessible label is unchanged, because it already names the region.

**Board and screens.** `Board` takes `patterned?: boolean` (default false) and passes it to every `Cell`. `GameScreen`
and `TutorialScreen` pass the setting value. The tutorial uses `full` view, so it shows the patterns first and doubles
as a test bed.

**Settings dialog.** A switch row labelled Colourblind patterns, built from the existing `TOGGLE_ITEMS` entry shape.

## Alternatives Considered

- **Draw patterns inside the 3D dough texture.** Pros: patterns follow the lighting. Cons: the scene model must carry
  pattern ids, and shader or texture code cannot run in the jsdom test setup. Rejected: the overlay grid is already
  aligned with the tray.
- **Force full view whenever patterns are on.** Pros: easy and testable. Cons: removes the 3D view for the players who
  turn patterns on. Rejected.
- **Automatic mode from a table of near-colour pairs.** Pros: matches the old SRS wording. Cons: 14 of 16 regions are in
  a close pair, so the table adds code and a test matrix and yields "always on". Rejected: replaced by default on.
- **Auto mode that follows `prefers-contrast: more`.** Pros: no change for players who do not need patterns. Cons: the
  signal rarely reaches colour-vision-deficient players, so the default would serve almost none of them, and it adds a
  hook and a media query. Rejected: default on serves them directly.
- **A child span with the pattern inside each cell.** Pros: independent of the button's own styles. Cons: an extra DOM
  element in up to 256 cells, and a child paints above the button's inset ring shadow, covering the hint and conflict
  rings. Rejected: the button background paints below rings and outline.
- **A `data-patterned` attribute on the Board root with CSS rules on `[data-region]`.** Pros: no prop threading. Cons:
  Tailwind v4 must be told to keep the selector styles, and tests lose the visible class. Deferred: possible later if
  the prop threading proves heavy.
- **Sixteen shapes of one weight.** Pros: no weights to tell apart. Cons: sixteen shapes are hard to draw as plain
  gradients and to tell apart at 29 px. Kept as a fallback only if the mock fails.
- **A letter or symbol glyph in each cell.** Pros: legible at any size. Cons: collides with the crumb, cookie and lock
  marks and with the 3D cookie. Deferred: a corner glyph is the last fallback.
- **Per-puzzle patterns only on adjacent close pairs.** Pros: less clutter. Cons: an extra pure function and a code
  path, and the pattern for a region changes between puzzles. Rejected for now.
- **Settings version bump to 2.** Rejected: `parseSettings` already defaults missing fields, and a bump would discard
  saved settings.

## Risks and Mitigations

- **Legibility at 32 px.** A pattern too fine or too coarse at the smallest cell is useless. Mitigation: build stage 1
  is a rendered mock at 32 x 29 px for all 16 styles, with the fallbacks in Open Questions and Alternatives ready.
- **Pattern ink versus lit dough.** In overlay view the ink sits over 3D dough whose colour changes with the lighting,
  so the 3 to 1 test against flat hex values is only a proxy and is not a WCAG 1.4.11 compliance claim. Mitigation: a
  manual check in overlay view, recorded in the Verification Plan and required before the design is marked complete.
- **Pattern over a crumb.** A crumb stays under the pattern in both views. In overlay view the 3D crumb sits under
  the grid, so lines pass over it. Mitigation: the manual check covers all cell states; if a crumb is unreadable, hide
  the pattern on crumb cells too.
- **Shapes that look like marks.** Concentric rings can resemble the cookie ring and a crosshatch can resemble the lock
  X. Mitigation: the cookie and locked cells carry no pattern, and the mock compares both shapes against the marks.
- **Default on changes the look for everyone.** Players who do not want patterns must find the switch. Mitigation: the
  switch is one tap from Home, and CUJ 2 covers it. A first-run chip is under Future Improvements.
- **Forced colours and high-contrast modes.** Gradients may be dropped when the browser forces colours. Mitigation: the
  cell label still names the region, so no information is lost; one manual check in forced-colours emulation.
- **Rollback.** An older build drops the new field on its next save. Mitigation: documented.
- **Security and scalability.** No security impact. The change draws static CSS gradients on at most 256 buttons. The
  gradient cost on a phone is untested, and phone performance is deferred; the manual check at 16x16 looks for jank.

## Future Improvements

- A first-run chip on Home pointing to the setting.
- Dark theme, which needs its own check of the pattern ink.
- A region name legend for pattern shapes.

## Detailed Implementation Plan

Build order. After each step, `npm run lint`, `./node_modules/.bin/tsc -b` and `npx vitest run` must pass. Step 3 also
updates the existing tests that build whole `Settings` objects, so the type check stays green.

1. **Mock, close-pair script and token test.** A throwaway HTML file in the scratchpad (not in the repo, so nothing to
   delete) renders 16 cells at 32 x 29 px with the gradients from the table below over a light dough colour and a dark
   dough colour, plus a crumb and a lock for comparison. Add `scripts/colour-pairs.ts` and the contrast test.
   Pass rule: a reviewer can tell all eight shapes apart in a screenshot at 1x scale, and rings and crosshatch are not
   mistaken for the cookie ring and lock. If two shapes fail, apply the spare-shape fallback in Open Questions and
   re-check. The mock result is recorded as one line in this document's Status.
2. **Pattern styles.** Add the utilities and `REGION_PATTERN`, with their tests. Run `npm run build` and confirm
   `--color-cocoa-deep` is in the built CSS.
3. **Setting.** Add the field, its parse line, and tests; fix the existing whole-`Settings` tests.
4. **Cell, Board and screens.** Pass `patterned` through, with component tests.
5. **Settings dialog row** and its test.
6. **Docs, manual checks, bundle gate.** Edit the documents only after the owner signs off the change list.

### Pattern gradients (build stage 1 mock and stage 2 CSS)

Ink is `var(--color-cocoa-deep)`. The tile is 8 px. `--pw` is the line width: 1 px thin, 2 px thick. `--pc` is the check
square size: 4 px thin, 6 px thick.

- `pattern-h`: `repeating-linear-gradient(0deg, ink 0 var(--pw), transparent var(--pw) 8px)`.
- `pattern-v`: the same with `90deg`.
- `pattern-d1`: the same with `45deg`. `pattern-d2`: the same with `-45deg`.
- `pattern-cross`: the `45deg` and `-45deg` stripe gradients as two layers.
- `pattern-check`: `conic-gradient(ink 25%, transparent 0 50%, ink 0 75%, transparent 0)` with
  `background-size: calc(var(--pc) * 2) calc(var(--pc) * 2)`.
- `pattern-grid`: the `0deg` and `90deg` stripe gradients as two layers.
- `pattern-ring`: `repeating-radial-gradient(circle at center, ink 0 var(--pw), transparent var(--pw) 8px)`.

Stripe and ring gradients repeat per cell button, anchored to the button's padding box, so they do not drift between
cells. Each shape utility sets only `background-image` and, where needed, `background-size`.

### Target Files to Create/Modify

#### 1. `src/index.css` (Modify)

- **Scope:** add `@utility` blocks `pattern-thin`, `pattern-thick`, `pattern-h`, `pattern-v`, `pattern-d1`,
  `pattern-d2`, `pattern-cross`, `pattern-check`, `pattern-grid`, `pattern-ring`, after the `@theme` block, using the
  gradients above.

#### 2. `src/components/regionStyles.ts` (Modify)

- **Scope:** export `REGION_PATTERN: readonly string[]` of 16 strings, each two literal class names from the table in
  Decision 3 (for example `'pattern-h pattern-thin'`). Literal strings only, so Tailwind sees them.

#### 3. `src/components/regionStyles.test.ts` (Modify)

- **Scope:** assert 16 entries, all unique, each made of one shape class and one weight class, that every class has an
  `@utility` of that name in `src/index.css` (read the file as `src/test/contrast.test.ts` does, and match
  `@utility <name> {`), and that none of the 40 close pairs (a literal list in the test, output of
  `scripts/colour-pairs.ts`) shares a shape.

#### 4. `scripts/colour-pairs.ts` (Create)

- **Scope:** reads `REGION_HEX`, applies the three Machado 2009 matrices at severity 1.0 in linear RGB, converts to Lab
  with a D65 white, and prints the pairs whose smallest CIE76 distance is below 15. Run with `node`, like
  `scripts/build-seedbank.ts`. The output is the list pasted into task 3.

#### 5. `src/test/contrast.test.ts` (Modify)

- **Scope:** add one `it` in the existing describe: `cocoa-deep` against each of the 16 region colours is at least 3 to
  1, using the existing `token()` helper and `REGIONS`, with the message `cocoa-deep on region-N`.

#### 6. `src/game/settings.ts` (Modify)

- **Scope:** add `colourblindPatterns: boolean` to `Settings` and `true` to `DEFAULT_SETTINGS`. `ActionSettings` is
  unchanged.

#### 7. `src/storage/settingsStorage.ts` (Modify)

- **Scope:** one parse line like `showTimer` for `colourblindPatterns`. `SETTINGS_VERSION` stays 1.

#### 8. `src/storage/storage.test.ts` (Modify)

- **Scope:** in `describe('settingsStorage')` add: a record without the field loads `true`; a record with a bad value
  (`'maybe'`, `3`) loads `true`; a valid `false` round-trips. Update the `custom: Settings` literal (about lines 63 to
  69) and the full-object `toEqual` (about lines 101 to 107) to include the field.

#### 9. `src/components/Cell.tsx` (Modify) and `src/components/Cell.test.tsx` (Modify)

- **Scope:** `patterned?: boolean` prop (default false) and the class on the button as in the Technical Plan. Tests:
  the button has the region's pattern classes when `patterned` is true and the state is `empty` or `crumb`; it has none
  for `cookie` and `locked`, and none when `patterned` is false, in both views. Do not reuse the existing overlay
  assertion that `cell.querySelector('span')` is null.

#### 10. `src/components/Board.tsx` (Modify) and `src/components/Board.test.tsx` (Modify)

- **Scope:** add `patterned?: boolean` to the props and pass it to every `Cell` in the existing map. If `Cell` is
  wrapped in `React.memo`, the new prop takes part in equality by default. Test: with `patterned`, cells of one region
  share one pattern class and different regions differ (select cells with `data-region`).

#### 11. `GameScreen.tsx`, `TutorialScreen.tsx` and `screens.test.tsx` (Modify)

- **Scope:** all under `src/components/screens/`. Read `useSettingsStore((s) => s.settings.colourblindPatterns)` near
  the top of each component (before any early return) and pass it as `patterned` to `Board`. Tests in the `GameScreen`
  and `TutorialScreen` describes: default settings give a pattern class on an empty cell; setting
  `colourblindPatterns: false` gives none; the tutorial (full view) shows patterns by default.

#### 12. `src/components/modals/SettingsModal.tsx` (Modify) and `src/components/modals/modals.test.tsx` (Modify)

- **Scope:** add `'colourblindPatterns'` to the `ToggleItem` key union and an entry `{ key: 'colourblindPatterns',
  label: 'Colourblind patterns' }` to `TOGGLE_ITEMS`. Test in `describe('SettingsModal')`: the switch named
  Colourblind patterns is checked by default; clicking it writes `colourblindPatterns: false` to the store and to
  `loadSettings()`, like the existing test near line 340. Update the two full-object `toEqual` blocks (about lines 354
  to 367) to include the field.

#### 13. Documents (Modify)

- **Scope:** the change list above: `docs/srs.md`, `docs/ui-plan.md`, `docs/plan.md`, and `CLAUDE.md`, only after
  owner sign-off. No `ASSETS.md` change: no asset is added, and that file does not exist yet.

### Verification Plan

- **Build:** run `npm run build`, then `npm run check:bundle`. Check that the initial chunk stays under 450 kB gzip and
  grows by less than 1 kB over the 100.82 kB recorded in `CLAUDE.md`. Record the pre-change size first.
- **Unit and component tests:** `npx vitest run`.
- **Lint and format:** `npm run lint` and `./node_modules/.bin/prettier --check .`. Markdown is checked with
  `npx markdownlint-cli2` through `npx` (it is not a project dependency, so this needs network access and adds nothing
  to `package.json`).
- **Manual, overlay view:** at a 360 px viewport, play 5x5, 10x10 and 16x16. Verify that the patterns are visible over
  the dough, that regions of every close pair (4 and 7, 6 and 11, 0 and 5, 8 and 13, 2 and 10) differ by shape, that a
  cookie and a lock show no lines, and that a crumb, the hint ring, the conflict ring and the focus outline are
  readable. Verify there is no visible jank at 16x16.
- **Manual, colour-vision check:** with browser devtools "emulate vision deficiencies" on, verify that the worst pairs
  (regions 4 and 7, 6 and 11, from Problem item 2) are distinguishable by pattern alone with patterns On, and not
  with patterns Off.
- **Manual, setting:** verify that the switch is on by default, that turning it off removes every pattern, and that the
  choice survives a reload.
- **Manual, flat and tutorial views:** open `?flat=1` and the tutorial with the setting On. Verify they show the same
  patterns as the main view.
- **Manual, forced colours:** verify in forced-colours emulation that the board stays playable.

<!-- Provenance: initial structural drafting via EGM; revised after review, 2026-12-02. -->
