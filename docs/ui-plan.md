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

Sixteen distinguishable dough and icing tones are needed, one per region of the largest tray: vanilla, chocolate,
strawberry, mint, blueberry, lemon, caramel, lavender, peach, matcha, plus six more to choose (for example raspberry,
orange, pistachio, cocoa, honey, sky). Each also has a pattern (dots, stripes, checks, waves, zigzag, rings,
crosshatch, stars, scales, plain, and six more). Patterns show when colourblind mode is on and whenever two regions
are too close in colour. Trays only use as many styles as they have regions, and neighbouring regions always get
colours far apart.

## 2. Screens

### 2.1 Loading (dropped)

Dropped per SRS `N-5`: there is no loading screen. The playable flat board is the first paint while the 3D scene
loads lazily.

### 2.2 Home

- Title "Crumb Tray" with the cookie mascot.
- Continue card when a saved puzzle exists: tier, size, elapsed time, lives.
- Tier picker: Easy, Medium, Hard, Expert, Master. Each shows solved count and best time.
- "How to play" card (opens the rules sheet) and the tutorial replay.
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
| Settings | gear | Tabs: Play, Look, Sound, Data. Changes apply at once. |
| Pause | pause button or `Esc` | Hides the tray (blur). Restart and New puzzle need a second tap. |
| Rules | rules button | Three rules with small 3D or SVG examples. |
| Hint | hint button | Highlights target and shows text. Buttons: Apply, Close. |
| Win | solving | Sprinkles, time, lives left, best time, Next puzzle, Home. |
| Fail | lives reach 0 | Retry same puzzle, New puzzle, Home. |
| Confirm | tier change mid-game | Only when the board has progress. |

Modals grow from the control that opened them and shrink back. Focus is trapped and returns on close.

### 2.5 Tutorial

A 4x4 tray with a character bubble and a dimmed backdrop. Steps: place the first cookie, row and column rule, mark with
crumbs, the touching rule, place the rest, use a hint. Skippable at any time.

## 3. Interaction

- **Input:** the scene is output-only (`pointer-events: none`); pointer, drag, and tap input stay on the transparent
  flat grid (`Board` in `overlay` mode), which aligns with the squashed tray and highlights hovered or dragged cells.
- **Tap:** toggles a crumb (default). **Double tap or long press:** cookie. See FR-8 for the settings.
- **Drag:** paints crumbs across cells. A small pill near the finger shows how many cells are covered. This idea is
  borrowed from Shikaku's drag-size pill.
- **Conflicts:** when on, cells that break a rule get a red rim and the offending row, column or region pulses once.
- **Hint:** the target cell lifts and glows, the related row, column or region tints, and a line of text explains.
- **Wrong cookie:** it wobbles, cracks into crumbs, a heart is bitten, and a locked crumb remains.
- **Feedback beyond sight:** every important event has a sound and an optional vibration.
- **Touch:** `touch-action: none` on the flat grid (`Board`) to stop scroll and zoom; the canvas takes no pointer
  events. Page scrolling stays available outside the grid.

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
- On a 360 px screen cells are about 51 px at 7x7, 36 px at 10x10, 30 px at 12x12 and 22 px at 16x16. The 44 px
  target holds up to about 8x8. Trays whose cells would fall under 40 px (9x9 and larger) start zoomed in with a
  pinch-to-zoom and drag-to-pan view, plus a reset button. 13x13 to 16x16 are meant for tablets and desktop, and
  phones will rely on zoom. Details to settle during the 3D phase (risk in `plan.md`).
- Quality setting: High (shadows, soft lighting), Low (no shadows, flat lighting, fewer segments). Auto-lowered when
  frame times are poor.
- Reduce motion replaces animations with instant state changes and removes camera movement.

## 5. Copy

Short, warm and plain. No jargon. Example toasts: "Nice find", "Crumb!", "That cookie is touching another". Text
is original. Strings live in one `src/lib/text.ts` file so translation can be added later.

## 6. Manual checklist (used for acceptance)

1. Complete the tutorial by touch on a 360 px phone viewport.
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
