# Tutorial and Accessibility (Slices 5a and 5b)

- **Author:** greenJIS
- **Status:** Approved
- **Date:** 2026-12-02

---

## Overview

Crumb Tray is playable and has a 3D scene, but a new player gets no teaching, and a screen-reader player hears nothing
when an action succeeds. This design adds two slices.

- **Slice 5a, accessibility.** A live region that announces the results of actions, measured contrast with token fixes,
  a focus colour that differs from the hint ring, ", conflict" and ", hint" cues in cell labels, and `aria-hidden` on
  the 3D canvas wrapper. It needs nothing from slice 5b.
- **Slice 5b, tutorial.** A scripted 4x4 puzzle on the `Board` in full mode, an offer card on Home, a Replay row in the
  Settings modal opened from Home, and a stored seen flag. It does not use the 5a live region, because the tutorial
  bubble is its own status element.

Each source file and test file belongs to one slice. Four shared files get separate edits in each slice and are listed
under both: `docs/plan.md`, `docs/ui-plan.md`, `docs/srs.md` and `src/components/screens/screens.test.tsx`.

The design covers [FR-34 and FR-35](../srs.md) (tutorial) and part of N-8 (accessibility). It defers FR-43 (region
patterns), the Rules sheet and an in-game tutorial entry. See Non-Goals.

### Terms

- **Overlay mode:** the default view. The `Board` is transparent and sits on top of the 3D scene as the input layer,
  and the scene draws colours and marks.
- **Full mode:** `Board` with `visuals="full"`. The `Board` draws its own colours and marks. Used when the scene is off
  (`?flat=1`, no WebGL) and by the tutorial.
- **Crumb:** a mark meaning "no cookie here". **Auto-crumbs:** a setting that crumbs the cells a new cookie rules out
  in its row, column and neighbours. **Auto-crumbs region:** the same for the cookie's region.
- **Region:** a connected group of cells that holds exactly one cookie. Regions are named by index
  (`region-0` to `region-15`, one colour token each).
- **Mark:** a cookie or a crumb drawn on a cell.
- **Placement mode (`placementMode`):** `'double'`, `'long'` or `'both'`. It sets which gesture places a cookie.
  A single tap always toggles a crumb, after a 250 ms wait for a possible second tap.
- **Pointer gesture machine:** `src/game/gestures.ts`. It turns pointer events into tap, alt (cookie), paint and
  preview callbacks. Space and Enter bypass it.
- **Colour tokens:** `cream` (page background), `cocoa` (text and rings), `crust` (button and cookie fill), all in the
  `@theme {}` block of `src/index.css`.
- **View:** the `GameView` value in `gameStore` (`'home'` or `'game'`).
- **Live region:** an element that a screen reader reads aloud when its text changes.
- **Envelope:** the versioned `localStorage` wrapper in `src/storage/envelope.ts`.
- **Seen flag:** the stored boolean `seen` that records that the player finished or skipped the tutorial.
- **Bubble:** the text box above the tutorial board that shows the current tutorial step.
- **Tutorial step:** one row of the step table in this document. **Build stage:** one stage of the build order.
- **Blocked line:** the bubble text shown when an input is not the allowed one.

## The Problem

1. **New players get no teaching.** [FR-34 and FR-35](../srs.md) are deferred since the first playable build, and Home
   has no offer to learn.
2. **Action results are silent to a screen reader.** Each cell has an `aria-label` with row, column, region and state
   (`cellLabel` in `src/lib/text.ts`), read when the cell gets focus. Placing a cookie, adding crumbs, a wrong cookie
   and a new hint produce no announcement. The win and fail modals use `role="alert"` and the toast uses
   `role="status"`.
3. **Contrast is unmeasured, and some pairs fail.** Cocoa text on the crust button fill is 4.23:1 (the bar is 4.5:1).
   The conflict ring `red-600` is 2.19:1 against region-1 (the bar for a non-text cue is 3:1). The hint ring and the
   focus outline are both cocoa, so they look the same.
4. **The tutorial cannot reuse the game store.** `useGameStore` writes `crumbtray:game:v1` on every move and records
   wins in stats. A tutorial through it would overwrite the saved puzzle and fake a win, which breaks FR-35.

## Goals

- A first-time player finishes the 4x4 tutorial by touch on a 360 px wide viewport and by keyboard, and can skip at any
  time.
- The tutorial never writes `crumbtray:game:v1` or `crumbtray:stats:v1` and never changes lives, hints or stats. Tests
  prove it after a full run and after a skip.
- The tutorial puzzle has exactly one solution, and every scripted target is a solution cell or a legal crumb cell.
- The seen flag round-trips, and a corrupt or missing record shows the offer again.
- Replay is reachable from the Settings modal when it is opened from Home.
- A screen-reader player hears the result of placing or removing a cookie, adding or removing crumbs, a wrong cookie
  and a new hint, each once.
- Text contrast is at least 4.5:1. The focus colour, the conflict ring and the cocoa ring and crumb marks of full mode
  are at least 3:1 against every region colour. A token test checks this and fails the build on a regression.

## Non-Goals

- **FR-43 region patterns and the colourblind setting.** In overlay mode the cells draw no colour, so a pattern setting
  would need patterns drawn on the tilted 3D tray or over a transparent grid. That needs a separate design. Until it
  ships, region identity in overlay mode is colour plus the region name in the cell label. This leaves a gap against
  N-8 ("no information by colour alone") for sighted colour-blind players. FR-36's persisted settings stay deferred
  with it.
- **The Rules sheet, the "How to play" card, a Rules button in the game HUD, and a tutorial entry from inside a game.**
  FR-34 asks only for an offer, a skip and a replay from Settings.
- **A real hint in the tutorial.** The last tutorial step explains hints in text and does not call the engine.
- **`axe-core`.** Role and label assertions in the existing tests cover the same structure.
- **Measuring 3D-lit marks.** Overlay-mode marks are checked by hand (see the manual list).
- **Focus kept across pause, `aria-rowcount`, `aria-colcount` and Settings-tab `aria-controls`.** They are manual
  checks, not planned code.
- **A visual difference between the conflict ring and the hint ring other than colour.** The label cue covers screen
  readers. A second visual cue goes with FR-43.
- **Claiming WCAG 2.2 AA conformance.** N-8 stays the contract. The docs may say the work targets Level AA of the Web
  Content Accessibility Guidelines (WCAG) 2.2.

## Decisions

The items marked **SRS change** amend or defer a written requirement. They take effect only when the owner signs off
this design.

1. **Scope.** The Rules sheet, the "How to play" card, the HUD Rules button, patterns and an in-game tutorial entry are
   out. **SRS change:** `docs/srs.md` FR-43 gets a "deferred" note, and `docs/plan.md` extends its existing deferral
   line (`plan.md:98`).
2. **Seen flag.** A new envelope `crumbtray:tutorial:v1` holds `{ seen: boolean }`. It has its own storage module and
   its own Zustand store. It is not a setting, so a corrupt settings record cannot re-offer the tutorial. The existing
   `settingsStorage` and `settingsStore` pattern is reused because it already handles corrupt and mismatched records.
   **SRS change:** FR-39 gains a fourth key (it lists three today).
3. **Tutorial game state.** `GameState` is constructed directly with `tier: 'easy'`, `level: 0`, `lives: 3`,
   `hintsLeft: 0`, `initialHints: 0`, `elapsedMs: 0`, `status: 'playing'`, `history: []`, `retried: false`. Nothing
   under `src/tutorial/` can import the stores or storage (ESLint), so it can never be saved.
4. **Tutorial options.** Auto-crumbs and auto-crumbs region are off, so the player marks crumbs by hand. `Board`
   gets `placementMode="both"` whatever the player's setting is. The tutorial ignores the game store's action toggle:
   a tap or Space is a crumb, and a double-tap, a 500 ms press or Enter is a cookie. **SRS change:** FR-34's list of
   topics is replaced by the tutorial step table in this document. The hint topic is covered by text only.
5. **Entry.** The tutorial opens only from Home, from the offer card or from a Replay row in the Settings modal opened
   from Home. `App` holds a `tutorialOpen` flag and renders `TutorialScreen` in place of `HomeScreen` while the flag is
   on and the view is `'home'`. If the view changes, `App` clears the flag. The game store is never started, so the
   timer (which needs `view === 'game'`) does not run.
6. **Who writes the seen flag.** `TutorialScreen` is outside `src/tutorial/`, so it may call the tutorial store. Skip
   and Done call `markSeen()` and then leave. "Start" on the offer card does not mark it. Escape leaves without marking
   it, so a stray key press does not dismiss the offer for good, and the offer returns on the next Home visit.
   "Not now" calls `markSeen()`.
7. **Offer card condition.** Home shows the offer when `seen` is false and `canContinue` is false
   (`HomeScreen.tsx:23`: no game in progress). A finished game in the store does not count as a save. A player with a
   game in progress does not see the offer, and finds Replay in Settings.
8. **Live region.** One persistent `role="status"` `aria-live="polite"` element in `GameScreen`, hidden visually with
   `sr-only`. It announces from a pure function over the previous and next `GameState` and the previous and next hint.
   It does not announce focus changes (the cell label does), wins and fails (the modals use `role="alert"`), or toast
   text (the toast has its own live region). **SRS change:** N-8's "a live region that announces row and column on cell
   focus" becomes "cell labels give row, column, region and state, and a live region announces action results".
9. **Contrast.** Text pairs need 4.5:1. The focus colour, the conflict ring and the full-mode cocoa ring and crumb
   marks need 3:1 against every region colour. The final values are in the Contrast paragraph of slice 5a.
10. **Verification.** Structure is checked with role, name and `aria-live` assertions in the existing test files.

### SRS change list for sign-off

1. FR-43: add "deferred to a later slice" (patterns and colourblind setting).
2. N-8: the live-region wording from Decision 8, and a non-binding line that the work targets WCAG 2.2 Level AA.
3. FR-34: the topics become the tutorial step table, and replay is from the Settings modal opened from Home.
4. FR-35: add "and does not write the saved game or stats records".
5. FR-39: four keys, the fourth being `crumbtray:tutorial:v1`.

## Technical Plan (Architecture)

### Tutorial puzzle and steps

A 4x4 board has only two row permutations where no two cookies touch, `(1, 3, 0, 2)` and `(2, 0, 3, 1)`. This layout
rules the second out, because it needs cells 2 and 4 in region A or cell 11 in region B twice. Region C is a single
cell.

```text
row 0:  A  A  A  B      cells  0  1  2  3
row 1:  A  A  B  B      cells  4  5  6  7
row 2:  C  D  B  B      cells  8  9 10 11
row 3:  D  D  D  B      cells 12 13 14 15
```

`regions = [0,0,0,1, 0,0,1,1, 2,3,1,1, 3,3,3,1]` (A=0, B=1, C=2, D=3) and `solution = [1, 3, 0, 2]` as columns, so the
solution cells are `[1, 7, 8, 14]`. `puzzle.test.ts` asserts exactly one solution.

| Step | Allowed input | Bubble text | Why it is legal |
| --- | --- | --- | --- |
| 1 | cookie at 8 | Region C is one cell. Double-tap or hold it to place a cookie. | Single-cell region. |
| 2 | crumb at 12 | One cookie per column. Tap the cell below it to crumb it. | Same column as 8. |
| 3 | crumb at 13 | Cookies never touch, even diagonally. Tap this neighbour. | Diagonal to 8. |
| 4 | cookie at 14 | Region D has one spot left. Place a cookie. | 9 shares row 2 with 8. 12, 13 are crumbs. |
| 5 | cookie at 7 | Row 1: cell 5 touches cookie 8, cell 6 shares a column with 14. | 5 is diagonal to 8. |
| 6 | cookie at 1 | One cell left in row 0. Place the last cookie. | Last row and column. |
| 7 | none | Solved. In a real game the Hint button shows the next move. Tap Done. | Text only. |

Cell 6 is excluded at step 5 by column 2, which cookie 14 holds. Each cookie step names the gesture. The crumb steps
note that a tap takes a quarter second to register.

Each tutorial step with an allowed input highlights that cell with the hint ring. A wrong input shows the blocked line
and changes no state. The blocked line is "Not there. Try the highlighted cell." when the cell is wrong, "Right cell,
other gesture. Double-tap or hold for a cookie, tap for a crumb." when the cell is right and the action is wrong, and
"Tap Done to finish." at step 7.

### Slice 5a: accessibility

**Live region.** The hook `useAnnouncement(game, hint)` in `src/hooks/useAnnouncement.ts` takes `GameState | null` and
`Hint | null`, keeps the previous values in refs, and returns `{ text: string; id: number }`. It calls the pure function
`announcement(prev, next, prevHint, hint)` in `src/lib/text.ts` and increments `id` only when the result is not null.
`GameScreen` renders `<span key={id}>{text}</span>` inside the region, so identical consecutive text is read again. The
hook runs before the `game === null` guard (`GameScreen.tsx:115`) and after the `hint` selector.

`announcement` returns `null` when any of these holds, so a new game, a resume, a retry, a tick and a modal state
announce nothing:

- `prev` is `null`, `prev.puzzle !== next.puzzle`, `prev.status !== 'playing'` or `prev.retried !== next.retried`;
- `next.status` is `won` or `failed` (the modals announce those);
- only `elapsedMs` changed and the hint did not change.

Otherwise it returns the first match, highest precedence first. It never uses `gameStore.lastEvent`, which stays set
between actions and would repeat on every timer tick.

1. **Wrong cookie.** `next.lives < prev.lives`. The cell is the one that became `locked`.
   "Wrong cookie, row R, column C. N lives left." ("1 life left" when N is 1.)
2. **Cookies.** The count of `cookie` cells changed by d. One cell: "Cookie placed, row R, column C." or
   "Cookie removed, row R, column C." More than one: "D cookies placed." or "D cookies removed."
3. **Crumbs.** The count of `crumb` cells changed by d. One cell: "Crumb added, row R, column C." or "Crumb removed, row
   R, column C." More than one: "D crumbs added." or "D crumbs removed." A drag-paint is one state change, so it is one
   announcement.
4. **Hint.** `hint !== null` and `hint !== prevHint` (reference comparison): "Hint: " plus `hintText(hint, size)`, the
   same text `HintBar` shows. A hint does not change `GameState`, so it cannot collide with the rows above. Applying a
   hint changes cells and clears the hint, and the cell rows above announce it.

Undo is covered by the cookie and crumb counts.

**Cell labels.** `cellLabel(puzzle, cells, cell, flags?)` in `src/lib/text.ts` gains an optional `flags` argument,
`{ conflict: boolean; hint: boolean }`. It appends ", conflict" and then ", hint". `Board.tsx:338` (the only production
call site) passes the flags it already has. Existing calls and tests that omit `flags` are unchanged.

**Contrast.** The new and changed tokens in the `@theme {}` block of `src/index.css`, with the computed ratios:

- `--color-focus: #1e40af` replaces cocoa for focus outlines. It is at least 3.95:1 against every region colour and
  7.91:1 against cream.
- `--color-cocoa-deep: #3d2410` is the text colour on `bg-crust` buttons. It is 5.95:1 against crust, where cocoa is
  4.23:1. The five buttons are in `HomeScreen.tsx:82`, `FailModal.tsx:38`, `PauseModal.tsx:53`, `HintBar.tsx:33` and
  `WinModal.tsx:61`.
- `--color-conflict: #991b1b` replaces `red-600` in the conflict ring (`Cell.tsx:62`, `ring-conflict`). It is at least
  3.77:1 against every region colour, where `red-600` is 2.19:1.
- The hint ring stays cocoa. The `region-*` colours are never edited. The cookie fill (crust) is not a contrast
  subject, because its cocoa ring carries the shape and is at least 4.63:1 against every region.
- Translucent text (`text-cocoa/75`, `text-cocoa/85`) is 4.72:1 and 6.14:1 over cream. Text over `bg-crust/15` is
  composited over cream in the test.

`src/test/contrast.ts` holds `contrastRatio(a: string, b: string): number`, `compositeHex(fg, bg, alpha): string` and
`readTokens(css: string): Record<string, string>`. The last parses `--color-<name>: #hex` lines from
`src/index.css`, read with `node:fs` so the test cannot drift from the real tokens.
`src/components/regionStyles.test.ts` already has local copies of the luminance helpers, and the plan moves them into
`contrast.ts` so one copy remains.

**Focus outline.** `focus-visible:outline-cocoa` becomes `focus-visible:outline-focus` in every file that has it
(listed in the file plan). `Cell.tsx:96` (`ring-cocoa` on the cookie mark) and the hint ring `Cell.tsx:64` keep cocoa.

**Canvas wrapper.** The wrapper `div` in `Board.tsx:310-316` gets `aria-hidden="true"`, because the grid carries the
semantics.

### Slice 5b: tutorial

```text
Home --(offer Start / Settings Replay)--> App.tutorialOpen --> TutorialScreen
                                                                 |  Board (full, placementMode both)
 input -> Board callbacks -> checkInput(step, input) -> useTutorial -> GameState (local)
                                    |                                   |
                         blocked line -> bubble                 step done -> next step
 Skip / Done -> tutorialStore.markSeen() -> crumbtray:tutorial:v1 ; App.tutorialOpen = false -> Home
```

**Puzzle and steps.** `src/tutorial/puzzle.ts` exports `TUTORIAL_PUZZLE: Puzzle` (`size: 4`, the regions above,
`solution: [1, 3, 0, 2]`). `src/tutorial/steps.ts` exports `TutorialStep`, `TUTORIAL_STEPS` (the table above as data,
`{ id: number; text: string; wrongCell: string; wrongGesture: string; allow: TutorialInput | null }`) and
`checkInput(step, input): 'allow' | 'wrong-cell' | 'wrong-gesture'`, where
`TutorialInput = { action: 'cookie' | 'crumb'; cell: number }`. `checkInput` returns `allow` only when the input equals
`step.allow`, `wrong-gesture` when the cell matches and the action does not, and `wrong-cell` otherwise (always, when
`allow` is `null`).

**Input mapping.** `TutorialScreen` passes `Board` four callbacks: `onTap` and `onCrumb` send
`{ action: 'crumb', cell }`, and `onAlt` and `onCookie` send `{ action: 'cookie', cell }`. `onTap` and `onAlt` come from
the pointer gesture machine, and `onCrumb` and `onCookie` from Space and Enter (`Board.tsx:293-300`). It passes no
`onPaint` and no `onPreview`, so a drag changes nothing. It passes
`hintCells={step.allow !== null ? [step.allow.cell] : []}`, empty `conflictCells` and `dragCells`, and an `onNotice`
that does nothing.

**State.** `src/tutorial/useTutorial.ts` exports `useTutorial()` returning
`{ step: TutorialStep; game: GameState; message: string | null; send(input: TutorialInput): void; done: boolean }`. It
holds `{ index, game, message }` in `useState`. On `allow` it applies `toggleCrumb(game, cell)` or
`placeCookie(game, cell, { autoCrumbs: false, autoCrumbsRegion: false })` from `src/game/actions.ts`, advances `index`
and clears `message`. On any other result it sets `message` to the step's blocked line and does not call an action, so
`placeCookie` is never called with a wrong cell (which would lock the cell and cost a life). `done` is true when the
last step is current. After step 6, `placeCookie` sets `status: 'won'`, which the tutorial ignores. The state restarts at
step 1 on every mount.

**Screen.** `src/components/screens/TutorialScreen.tsx` exports `TutorialScreen({ onExit }: { onExit: () => void })`. It
renders a heading, the bubble (`role="status"`, above the board so it never covers a cell at 360 px), `Board` with
`visuals="full"` (no three.js is loaded), a Skip button and, at the last step, a Done button. Skip and Done call
`markSeen()` and then `onExit()`. A `keydown` listener on `window`, added while the screen is mounted, calls `onExit()`
for Escape and does not mark the flag. Focus stays on the grid, and the bubble text change is read through its
`role="status"`.

**Isolation.** `eslint.config.js` gets a block for `src/tutorial/**/*.{ts,tsx}` after the `src/**` block that ends at
line 47, with `ignores: ['src/tutorial/**/*.test.{ts,tsx}']`. Flat config replaces a rule's options when a later block
sets the same rule, so this block repeats the `three` group (`three`, `three/*`, `@react-three/*`) and adds
`**/store/**` and `**/storage/**`. It also bans `localStorage`, `sessionStorage` and `indexedDB` through
`no-restricted-globals`, and `window.*` and `globalThis.*` access to them through `no-restricted-properties`.

**Storage and store.** `STORAGE_KEYS` gains `tutorial: 'crumbtray:tutorial:v1'`. `src/storage/tutorialStorage.ts`
exports `loadTutorialSeen(): boolean` and `saveTutorialSeen(seen: boolean): void` (version 1, parser accepts only
`{ seen: boolean }`, otherwise `false`; `writeEnvelope` already swallows write errors). `src/store/tutorialStore.ts`
exports `useTutorialStore` with `seen: boolean`, `markSeen(): void` (sets state, then saves) and
`resetTutorialStoreForTests(): void`.

**Entry.** `App.tsx` holds `tutorialOpen` in `useState` and clears it during render when the view is not `'home'`.
`HomeScreen` takes a required prop `onStartTutorial: () => void`. It shows the offer card (heading, "Start" and
"Not now") under Decision 7. `SettingsModal` gains an optional prop `onReplayTutorial?: () => void` and shows a
"Replay tutorial" button at the end of the Play tab only when the prop is given. `HomeScreen` passes a handler that
closes the Settings modal and calls `onStartTutorial`. `GameScreen` does not pass the prop.

## Alternatives Considered

### Tutorial state and input

- **Run it through `useGameStore` with a flag.** `persistTransition` writes `crumbtray:game:v1` on every move and
  records stats wins.
- **Widen `GameState.tier` to `TierId | 'tutorial'`.** Touches `parseGame`, `TIERS[tier]` lookups and every caller.
- **A second input path that bypasses `Board`.** The wrapper uses the same four callbacks, so a bypass adds code and
  keeps nothing the wrapper does not.
- **Auto-crumbs on in the tutorial.** After the first cookie nothing is left to crumb by hand, so the crumb and touching
  steps could not be taught.

### Tutorial hint

- **A real `requestHint` and `applyHint`.** It returns wrong crumbs, then a technique step, then a region hint that
  cannot be applied, and engine behaviour can change.
- **A scripted fake hint with a fill button.** It teaches hints without using one and needs a gated button. Text on the
  last step does the job.

### Seen flag and entry

- **A `tutorialSeen` field in `Settings`.** It is not a preference, and a corrupt settings record would re-offer the
  tutorial.
- **A new `GameView` value.** Touches `App.tsx`, the store and the App tests. A local flag is enough.
- **A tutorial entry from inside a game.** Needs pause, timer and return-screen handling. FR-34 needs only Settings.

### Live region

- **Announce row and column on focus.** The cell label already carries them, so it would be read twice.
- **Announce wins, fails and notices.** The modals use `role="alert"` and the toast has its own live region.
- **Announce from `lastEvent`.** It stays set between actions, so the timer tick would repeat it.

### Other

- **A full Rules sheet with SVG or 3D examples.** Art work that FR-34 does not require.
- **One design per topic (tutorial, patterns, accessibility).** They share `Cell`, text helpers and one checklist. With
  patterns out, two slices remain.
- **`axe-core` in jsdom.** With `color-contrast` off and no CSS it asserts only roles and labels that the existing
  tests already assert.
- **Patterns in overlay mode** (a layer on the transparent cell, the flat view forced, or flat-board only). Each is
  misaligned over the tilted tray, changes the main view for the players who need it most, or does nothing in the
  default view. They need their own design.

## Risks and Mitigations

- **Storage write fails.** `writeEnvelope` ignores the error and the store keeps `seen` in memory, so the offer does
  not return in the same session. It may return on the next launch. Accepted.
- **Corrupt tutorial record.** `loadTutorialSeen` returns `false` and the offer shows.
- **Escape never marks the flag.** A player who starts and presses Escape sees the offer on the next Home visit.
  Accepted, because a stray key should not dismiss it for good.
- **Existing players** see the offer once, unless a game is in progress. They must tap "Not now".
- **A wrong cookie reaching `placeCookie`.** It would lock a cell and cost a life. `useTutorial` calls an action only
  after `checkInput` returns `allow`, and a test places a wrong cookie at every step.
- **Isolation bypass.** The lint rule cannot catch a computed key such as `localStorage['x']`. The flow test asserts
  that no `crumbtray:game:v1` or `crumbtray:stats:v1` key is written by a tutorial run, and the game and stats stores
  are unchanged. `useAutosave` writes the saved game on tab hide and page close, and `persistTransition` writes it on
  every move. With a saved game in the store, a `pagehide` during the tutorial rewrites the same game, so the test
  compares values and not write counts.
- **Contrast fixes change the look.** The token changes affect the HTML UI only, not the 3D scene colours. A new
  contrast failure fails the token test.
- **Overlay marks are not measured.** They are checked by hand, and recorded in the manual list.
- **FR-43 gap.** Region identity in overlay mode is colour plus the region name in the label. The owner decides whether
  that is acceptable for this slice.
- **Security and scalability.** There is no network access, no new dependency and no user text. The tutorial adds one
  boolean to `localStorage`. N/A for scale. The tutorial and its code are not loaded into the 3D scene chunk, and
  `npm run check:bundle` guards the 450 kB initial limit.
- **Rollback.** Reverting the code leaves `crumbtray:tutorial:v1` in storage, where it is ignored.

## Detailed Implementation Plan

### Build order

Each build stage leaves the repo building, linted and tested. Stages 1 to 3 are slice 5a and stages 4 to 8 are slice 5b.

1. **Contrast** (5a): `contrast.ts` helpers, token changes, the token test, the five button text colours, the conflict
   ring colour.
2. **Labels and focus** (5a): `cellLabel` flags, `outline-focus`, `aria-hidden` on the canvas wrapper, the
   `App.flow.test.tsx` update.
3. **Live region** (5a): `announcement`, `useAnnouncement`, the `GameScreen` region, and the 5a doc edits (`docs/plan.md`,
   `docs/ui-plan.md` section 3 and the 5a manual items, `docs/srs.md` N-8 and FR-43).
4. **Tutorial storage and store** (5b).
5. **Tutorial core** (5b): puzzle, steps, `useTutorial`, the ESLint block.
6. **Tutorial screen** (5b): `TutorialScreen`, the `App` flag.
7. **Entry points** (5b): offer card, Settings Replay row.
8. **Final gate and 5b docs** (5b): `docs/srs.md` FR-34, FR-35 and FR-39, `docs/ui-plan.md` sections 2.2, 2.4, 2.5 and
   the 5b manual items, `docs/plan.md` status, `CLAUDE.md`.

### Target files, slice 5a

Create:

- `src/test/contrast.ts`: `contrastRatio`, `compositeHex`, `readTokens` (test support only).
- `src/test/contrast.test.ts`: asserts `cocoa` on `cream` at least 4.5; `cocoa-deep` on `crust` at least 4.5;
  `cocoa` at `/75` and `/85` over `cream`, and over `crust` at `/15` composited on `cream`, at least 4.5; `focus` on
  `cream` and on each of `region-0` to `region-15` at least 3; `conflict` on each region at least 3.
- `src/hooks/useAnnouncement.ts` and `src/hooks/useAnnouncement.test.tsx`: renders the hook with a `GameState` built
  by `newGame` from the test helpers in `src/game/testing.ts` and applies `placeCookie`, `toggleCrumb`, `paintCrumbs`
  and a hint. Cases: each announcement string exactly; a wrong cookie then a hint announces the hint; a timer tick
  alone announces nothing and keeps `id` the same; a retry announces nothing; a puzzle change announces nothing.

Modify:

- `src/lib/text.ts` and `src/lib/text.test.ts`: add `announcement` and the `flags` argument of `cellLabel`. Cases: each
  string above, precedence (a wrong cookie that also changes crumbs), every `null` rule, and labels with and without
  flags (a cell with both flags ends with ", conflict, hint").
- `src/components/Board.tsx` and `src/components/Board.test.tsx`: pass the flags, add `aria-hidden="true"`. Tests: the
  canvas wrapper has `aria-hidden` in overlay mode, and a conflict cell's label contains ", conflict".
- `src/components/Cell.tsx` and `src/components/Cell.test.tsx`: `outline-focus` at line 85 and `ring-conflict` at line 62.
- `src/components/regionStyles.test.ts`: import the luminance helpers from `src/test/contrast.ts`.
- `src/components/` files that contain `focus-visible:outline-cocoa`, with their line numbers today:
  `ActionToggle.tsx:29`, `HintBar.tsx:33,40`, `Hud.tsx:58,65,72`, `modals/FailModal.tsx:38,46,53`,
  `modals/PauseModal.tsx:53,62,71,83`, `modals/SettingsModal.tsx:66,79,113,136,185,196`, `modals/WinModal.tsx:61,68`,
  `screens/GameScreen.tsx:152,162`, `screens/HomeScreen.tsx:35,82,98`. The class becomes `outline-focus`. In the five
  crust buttons (`HintBar.tsx:33`, `FailModal.tsx:38`, `PauseModal.tsx:53`, `WinModal.tsx:61`, `HomeScreen.tsx:82`) the
  text class `text-cocoa` becomes `text-cocoa-deep`.
- `src/components/screens/GameScreen.tsx` and `src/components/screens/screens.test.tsx`: call `useAnnouncement`, render
  the region. Tests: the region has `role="status"` and `aria-live="polite"`; after a cookie action its text is
  "Cookie placed, row R, column C."; after a wrong cookie it is the wrong-cookie text; after a crumb it is the crumb
  text; two identical announcements in a row both replace the span (the `key` changes).
- `src/App.flow.test.tsx`: line 144 asserts `toHaveAccessibleName(/locked crumb$/)` on a wrong-cookie cell that has
  `showConflicts` on, so the label ends ", conflict". The assertion becomes `/locked crumb, conflict$/`.
- `src/index.css`: `--color-focus`, `--color-cocoa-deep`, `--color-conflict`.
- `docs/plan.md`: section 6 gets "5a" and "5b" labels without renumbering, and the deferral list at `plan.md:98` is
  extended with the Rules sheet, the in-game tutorial entry and the colour-only region gap. The risk "colour regions hard
  to tell apart" says patterns are deferred.
- `docs/ui-plan.md`: section 3 gets the announcement strings. Section 6 gets the 5a manual items (screen reader hears a
  cookie, crumbs, a wrong cookie and a hint, with the reader name and version; `display: contents` rows read as rows in
  Safari with VoiceOver, with a follow-up if not; overlay marks visible against every region; 200 percent zoom).
- `docs/srs.md`: N-8 wording and FR-43 "deferred" note (SRS changes 1 and 2).

### Target files, slice 5b

Create:

- `src/storage/tutorialStorage.ts`: `loadTutorialSeen`, `saveTutorialSeen`.
- `src/store/tutorialStore.ts` and `src/store/tutorialStore.test.ts`: `markSeen` sets state then saves; a throwing
  `Storage.prototype.setItem` (a spy) still leaves `seen` true. `beforeEach` calls `localStorage.clear()` and
  `resetTutorialStoreForTests()`.
- `src/tutorial/puzzle.ts` and `puzzle.test.ts`: `validatePuzzleShape(TUTORIAL_PUZZLE) === null` and
  `countSolutions(TUTORIAL_PUZZLE, 2) === 1` (both from `../engine/index.ts`).
- `src/tutorial/steps.ts` and `steps.test.ts`: seven steps with ids 1 to 7; step 7 has `allow: null`; every `allow.cell`
  of a cookie step is a solution cell; every crumb step cell is not a solution cell and is empty when its step starts.
  `checkInput` returns `allow`, `wrong-gesture` and `wrong-cell` for the cases above, and `wrong-cell` for every input at
  step 7.
- `src/tutorial/useTutorial.ts` and `useTutorial.test.tsx`: plays steps 1 to 6 with the allowed inputs and asserts, after
  each call, the expected `step.id`, the cell states, `lives === 3` and `message === null`, and `done === true` at step
  7. A wrong cell and a wrong gesture at every step leave `game` and `step` unchanged and set the blocked line. Input at
  step 7 leaves `done` true and changes nothing. After a full run `localStorage` has no `crumbtray:game:v1` or
  `crumbtray:stats:v1` key.
- `src/components/screens/TutorialScreen.tsx`: tested in `screens.test.tsx`.

Modify:

- `src/storage/envelope.ts`: add `STORAGE_KEYS.tutorial`.
- `src/storage/storage.test.ts`: `STORAGE_KEYS` test at lines 22-30 gets the fourth key. Add tutorial cases (valid,
  missing, corrupt, wrong version).
- `src/components/screens/HomeScreen.tsx`: the `onStartTutorial` prop, the offer card, and the Replay handler passed to
  `SettingsModal`.
- `src/components/screens/screens.test.tsx`: `beforeEach` calls `resetTutorialStoreForTests()`, and the six `HomeScreen`
  renders (lines 65, 92, 97, 118, 125, 133) pass `onStartTutorial`. New cases: the offer shows when `seen` is false and
  no game is in progress; "Not now" hides it and sets `seen`; "Start" calls `onStartTutorial` and does not set `seen`; it
  is hidden when a game is in progress. `TutorialScreen` cases: the bubble shows step 1 text; a tap on cell 8 shows the
  wrong-gesture line and a double-tap places the cookie (the cell label changes); cell 8 shows the hint ring; Done
  appears only at step 7; Skip and Done call `markSeen` and `onExit`; Escape calls only `onExit`; focus is still on the
  grid after a step.
- `src/components/modals/SettingsModal.tsx` and `modals.test.tsx`: the optional `onReplayTutorial` prop and the Play-tab
  button. Tests: no button without the prop, and the prop is called on click.
- `src/App.tsx`, `src/App.test.tsx`, `src/App.flow.test.tsx`: the `tutorialOpen` flag. `App.test.tsx` `beforeEach` resets
  the tutorial store. Cases: Start on the offer card shows `TutorialScreen`; Escape returns to Home with the offer still
  shown; Skip returns to Home without the offer. The flow test saves a game in the store, runs the tutorial from Home,
  and asserts the game store, the stats store and the `crumbtray:game:v1` value are unchanged, and repeats after Skip.
- `eslint.config.js`: the `src/tutorial/**` block.
- `docs/srs.md`: FR-34, FR-35 and FR-39 (SRS changes 3 to 5).
- `docs/ui-plan.md`: sections 2.2 (offer card), 2.4 (Replay row, Play tab), 2.5 (final steps and the gesture contract)
  and 6 (5b manual items: tutorial by touch at 360 px and by keyboard only, with the focused cell visible while the
  bubble shows).
- `docs/plan.md`: status line for 5b.
- `CLAUDE.md`: status, the deferral list, `src/tutorial/` in the directory map, `STORAGE_KEYS.tutorial`, and the rule that
  tutorial code never imports the game or stats stores and never writes `crumbtray:game:v1`.

Delete: none. `package.json` is unchanged, because there is no new dependency.

### Verification Plan

- **Unit and component tests:** as listed per file.
- **Gates:** `npx tsc -b`, `npm run lint`, `npx prettier --check .`, `npx vitest run`, `npm run build`,
  `npm run check:bundle` (initial JS under 450 kB gzip) and `npx markdownlint-cli2 CLAUDE.md "docs/**/*.md"`. ESLint
  ignores `docs`, so markdownlint and prettier cover it.
- **Manual, recorded in `docs/ui-plan.md` section 6:** the items listed above for each slice, and reduced motion.
- **Browser run:** agent-browser at 360 px through the offer card, all seven tutorial steps, a wrong cell, a wrong
  gesture, Skip, and Replay from Settings. Pass when the offer is gone after Skip, no `crumbtray:game:v1` write occurs,
  and Replay starts at step 1.
