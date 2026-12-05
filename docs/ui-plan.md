# Crumb Tray – UI Plan

Screens, interaction and look. The SRS (`srs.md`) wins if they disagree. The "UI will be different" instruction from
the owner means this plan must not copy the original's layout, colours or art.

## 1. Look and feel

Cozy, warm, tactile. A wooden baking tray on a linen cloth, soft top light, gentle shadows, rounded props.

- **Palette (proposed):** cream page `#fbf3e4`, cocoa ink `#5a3a1a`, crust `#d99a4e`, plus eight region colours (below).
  Final values are set in the `@theme {}` block of `src/index.css`.
- **Type:** one rounded, friendly typeface, self-hosted through `@fontsource`. To be chosen when UI work starts.
- **Controls:** soft "dough" buttons with a thick rounded edge and a press-down effect. No glossy gradients.
- **Mascot:** the cookie itself, a round cookie with chips and a small face that blinks when idle and smiles on a win.
- **Motion:** gentle. Cookies squish into place, crumbs fall and settle, a wrong cookie wobbles and crumbles. Win
  scatters sprinkles. Everything honours reduce motion.

### Region colours

sixteen distinguishable dough and icing tones are needed, one per region of the largest tray: vanilla, chocolate,
strawberry, mint, blueberry, lemon, caramel, lavender, peach, matcha, plus six more to choose (for example raspberry,
orange, pistachio, cocoa, honey, sky). Each also has a CSS-gradient pattern from eight shapes in two weights (Section
3), shown when the Colourblind patterns setting is on (the default). Trays only use as many styles as they have
regions, and neighbouring regions always get colours far apart.

## 2. Screens

### 2.1 Loading (dropped)

Dropped per SRS `N-5`: there is no loading screen. The playable flat board is the first paint while the 3D scene
loads lazily.

### 2.2 Home

- Title "Crumb Tray" with the cookie mascot.
- Continue card when a saved puzzle exists: tier, size, elapsed time, lives.
- Tier picker: Easy, Medium, Hard, Expert, Master. Each shows solved count and best time.
- Tutorial offer card ("New to Crumb Tray?") shown when `seen` is false and no game is in progress: "Start" opens the
  tutorial without marking `seen`; "Not now" marks `seen` (`crumbtray:tutorial:v1`) and hides the card. Replay is in
  Settings opened from Home; the "How to play" card is deferred (`plan.md`).
- Settings button and a footer with version and credits.

### 2.3 Game

Layout, portrait phone (360 px wide):

```text
+------------------------+
| home    Crumb Tray  gear|   header
| tier  hearts   time  || |   status row
|                        |
|        3D tray         |   squashed overlay canvas
|                        |
| [crumb|cookie]  undo   |   action toggle, undo
| hint (3)        rules  |
+------------------------+
```

- Landscape and desktop: tray on the left, controls in a column on the right.
- The canvas is the squashed overlay rectangle (`trayLayout`) under the tilted orthographic camera, sized to fit the
  tray width plus rim behind the flat grid.
- Hearts: three cookie-bite icons. A lost life plays a bite animation.
- Action toggle: one two-state control labelled by icons (crumb, cookie). The active one is raised.
- Hint button shows the remaining count. Rules button opens a sheet with the three rules and a diagram.
- A thin progress strip shows cookies placed out of N.
- Left-handed layout mirrors the control column.

### 2.4 Modals

| Modal | Opens from | Notes |
| --- | --- | --- |
| Settings | gear | Tabs: Play, Look, Sound, Data. Play tab ends with "Replay tutorial" when opened from Home. |
| Pause | pause button or `Esc` | Hides the tray (blur). Restart and New puzzle need a second tap. |
| Rules | rules button | Three rules with small 3D or SVG examples. |
| Hint | hint button | Highlights target and shows text. Buttons: Apply, Close. |
| Win | solving | Sprinkles, time, lives left, best time, Next puzzle, Home. |
| Fail | lives reach 0 | Retry same puzzle, New puzzle, Home. |
| Confirm | tier change mid-game | Only when the board has progress. |

Modals grow from the control that opened them and shrink back. Focus is trapped and returns on close. When opened
from Home, Settings renders a "Replay tutorial" button at the end of the Play tab (closing Settings and starting the
tutorial); opened from a game it omits the button. The `Look` tab exposes `Theme` (`System`, `Light`, `Dark`; default
`System`) and `Graphics quality` (`High`, `Low`; default `High`), and the `Sound` tab exposes `Sound` (switch, default
on), `Volume` (`0–100` slider, default `60`), and `Vibration` (switch, default on), persisting immediately to
`crumbtray:settings:v1`.

### 2.5 Tutorial

A guided 4x4 tray (`TutorialScreen`) with a "How to Play" header, a "Skip" button, a `role="status"` bubble above the
grid (never covering a cell at 360 px), and `Board` in `full` mode (no 3D scene or dimmed backdrop). Each mount starts
at step 1 on the fixed puzzle (`regions = [0,0,0,1, 0,0,1,1, 2,3,1,1, 3,3,3,1]`, solution `[1, 7, 8, 14]`), with the
active step's target cell highlighted by the hint ring:

1. Cookie at cell 8 (Region C has one cell).
2. Crumb at cell 12 (same column as cell 8).
3. Crumb at cell 13 (diagonal to cell 8; cookies never touch).
4. Cookie at cell 14 (only cell left in Region D).
5. Cookie at cell 7 (row 1 deduction).
6. Cookie at cell 1 (last cell in row 0).
7. Text-only final step explaining that the Hint button shows the next move in a real game, with a "Done" button.

**Gesture and persistence contract:** `Board` runs with `placementMode="both"`, auto-crumbs off, and no drag-paint
callbacks (`onPaint` and `onPreview` omitted, so dragging does nothing), ignoring the game store's action toggle and
`placementMode` setting. Tap (after the 250 ms double-tap wait) or `Space` sends a crumb; double-tap, 500 ms press,
or `Enter` sends a cookie. A wrong cell shows `"Not there. Try the highlighted cell."`, the right cell with the wrong
gesture shows `"Right cell, other gesture. Double-tap or hold for a cookie, tap for a crumb."`, and input on step 7
shows `"Tap Done to finish."` without changing state or lives. "Skip" and "Done" mark `seen` (`crumbtray:tutorial:v1`)
and return to Home; `Escape` returns without marking `seen`. Tutorial code never imports the game or stats stores or
writes `crumbtray:game:v1` or `crumbtray:stats:v1`.

## 3. Interaction

- **Input:** the scene is output-only (`pointer-events: none`); pointer, drag, and tap input stay on the transparent
  flat grid (`Board` in `overlay` mode), which aligns with the squashed tray and highlights hovered or dragged cells.
- **Tap:** toggles a crumb (default). **Double tap or long press:** cookie. See FR-8 for the settings.
- **Drag:** paints crumbs across cells. A small pill near the finger shows how many cells are covered. This idea is
  borrowed from Shikaku's drag-size pill.
- **Conflicts:** when on, cells that break a rule get a red rim and the offending row, column or region pulses once.
- **Hint:** the target cell lifts and glows, the related row, column or region tints, and a line of text explains.
- **Wrong cookie:** it wobbles, cracks into crumbs, a heart is bitten, and a locked crumb remains.
- **Feedback beyond sight:** every gameplay event (`cookie`, `crumb`, `erase`, `wrong`, `hint`, `undo`, `win`, `fail`)
  triggers a synthesized Web Audio cue and an optional `navigator.vibrate` pulse in both `GameScreen` and
  `TutorialScreen`, ignoring initial mount, puzzle switches, retries, timer ticks, and settings-only changes.
- **Touch:** `touch-action: none` on the flat grid (`Board`) to stop scroll and zoom; when `Move` mode is on in overlay
  view, the grid swaps to `touch-pan-x touch-pan-y` and ignores touch/pen presses so one finger scrolls the board. The
  canvas takes no pointer events. Page scrolling stays available outside the grid.

### Region patterns

Patterns are on by default via the `Colourblind patterns` switch in Settings. When enabled, `Cell` applies the region's
CSS-gradient pattern (`cocoa-deep` ink) to `empty` and `crumb` cells in both `overlay` and `full` views, never to
`cookie` or `locked` cells. No close-colour pair shares a shape:

| Region | Shape | Weight | Region | Shape | Weight |
| --- | --- | --- | --- | --- | --- |
| 0 | Horizontal stripes | thin | 8 | Crosshatch | thin |
| 1 | Horizontal stripes | thick | 9 | Checks | thin |
| 2 | Vertical stripes | thin | 10 | Crosshatch | thick |
| 3 | Diagonal 45° | thin | 11 | Grid | thin |
| 4 | Vertical stripes | thick | 12 | Checks | thick |
| 5 | Diagonal 45° | thick | 13 | Concentric rings | thin |
| 6 | Diagonal -45° | thin | 14 | Grid | thick |
| 7 | Diagonal -45° | thick | 15 | Concentric rings | thick |

### Keyboard

| Key | Action |
| --- | --- |
| Arrow keys | Move cell focus |
| `Space` | Toggle crumb |
| `Enter` | Place or remove cookie |
| `U` | Undo |
| `H` | Hint |
| `Esc` | Pause |

A visible focus ring (`outline-focus`) is drawn on the flat grid (`Cell`) and the focused cell label gives screen
readers `"row 3, column 5, region mint, empty"` (appending `, conflict` and `, hint` when active).

### Live announcements

`GameScreen` renders a visually hidden `role="status"` `aria-live="polite"` region that announces action results:

- **Wrong cookie:** `"Wrong cookie, row R, column C. N lives left."` (`"1 life left."` when 1 remains).
- **Cookies:** `"Cookie placed, row R, column C."`, `"Cookie removed, row R, column C."`, or `"D cookies placed."` /
  `"D cookies removed."` (cookie placements with auto-crumbs announce the cookie only).
- **Crumbs:** `"Crumb added, row R, column C."`, `"Crumb removed, row R, column C."`, or `"D crumbs added."` /
  `"D crumbs removed."` (a drag-paint or undo announces once).
- **Hint:** `"Hint: <hint text>"`, matching `HintBar`.
- **Silent transitions:** new game, resume, retry, timer ticks, win/fail (modals use `role="alert"`), and toast notices
  (announced by `Toast`).

## 4. Responsive and quality rules

- Breakpoints: `narrow` under 860 px wide, `short` under 600 px tall in landscape. Exact names are set with the `@theme`
  tokens.
- On a 328 px board root (360 px screen with 16 px side padding), overlay cell width is 44 px at 5x5–6x6, 40 px at
  7x7, 35.7 px at 8x8, 32.2 px at 9x9, and 32 px from 10x10 up; under the 25-degree squash, hit heights at zoom 1 are
  39.9 px (5x5–6x6), 36.3 px (7x7), 32.3 px (8x8), 29.1 px (9x9), and 29.0 px (10x10+). Every overlay tray starts at
  zoom 1 with a `Tray view` toolbar (`Zoom out`, `Zoom in`, `Fit`, `Move`, and live zoom `%`): two 1.25x steps reach
  at least 44 px hit height on every size (up to `ZOOM_MAX = 2`), `max-h-[70svh]` caps scroll height while zoomed, and
  `Move` mode enables single-pointer touch panning (`full` view keeps zoom 1 with no toolbar). 13x13 to 16x16 are meant
  for tablets and desktop, and phones rely on zoom and Move mode.
- Quality setting: High (shadows, soft lighting), Low (no shadows, flat lighting, fewer segments). Auto-lowered when
  frame times are poor.
- Reduce motion replaces animations with instant state changes and removes camera movement.

## 5. Copy

Short, warm and plain. No jargon. Example toasts: "Nice find", "Crumb!", "That cookie is touching another". Text
is original. Strings live in one `src/lib/text.ts` file so translation can be added later.

## 6. Manual checklist (used for acceptance)

1. Complete the tutorial by touch on a 360 px phone viewport, confirming the bubble never covers a board cell.
2. Complete an Easy puzzle with only taps, then another with only the keyboard.
3. Lose all lives. Retry works and restores lives and hints.
4. Use every hint type and apply one. Undo it.
5. Reload mid-puzzle. State, undo history and time are restored.
6. Switch theme, colourblind mode, reduce motion and left-handed layout. Nothing breaks and nothing overlaps.
7. Disable WebGL in the browser. The fallback message and 2D board work.
8. Check text contrast and focus rings with the browser accessibility tools.
9. Run on a mid-range phone. The board holds 60 fps in High or auto-drops to Low.
10. Screen reader hears cookie placed/removed, crumb added/removed, wrong cookie, and hint from the live region (note
    screen reader name and version).
11. Verify `display: contents` rows (`role="row"`) read as rows in Safari with VoiceOver; file a follow-up if not.
12. Overlay marks (cookies, crumbs, locked crumbs) are visible against every region colour.
13. Play and navigate at 200% browser zoom without overlap or clipped controls.
14. Complete the tutorial by keyboard only (Arrow keys, Space, Enter, Done), confirming the focused cell stays visible
    while the bubble shows and Escape returns without dismissing the Home offer.
15. On a 360 px phone viewport at 6x6, 9x9, 12x12, and 16x16, verify the `Tray view` toolbar reaches >= 44 px hit
    height within two `Zoom in` taps, `Move` mode pans every cell with one finger without placing marks, arrow keys
    scroll focused cells into view, and a screen reader announces the percentage once per step.
16. At 200% browser zoom and on a 360 x 640 px viewport, verify the toolbar does not overlap the tray and the capped
    board root (`max-h-[70svh]`) scrolls cleanly while zoomed.
17. On the Settings `Sound` tab, verify Web Audio tones play at default volume (`60%`) on cookie/crumb/erase/wrong/hint/
    undo/win/fail moves, scale with the `Volume` slider, stay silent when `Sound` is Off or volume is `0`, and do not
    fire on timer ticks, puzzle switches, retries, or settings toggles.
