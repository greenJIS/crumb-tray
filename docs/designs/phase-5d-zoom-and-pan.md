# Phase 5d: Tray zoom and pan

- **Author:** greenJIS
- **Status:** Approved (Stage 1 passed: 16x16 zoom 2 p95 16.7 ms on hardware GL; aligned at 1.25/1.56/2)
- **Date:** 2026-12-02

## Overview

FR-12 asks for touch targets of at least 44 CSS pixels where the tray size allows it, with pan and zoom for trays that
are too large for a 360 px phone. Today the board never zooms and, on touch screens, it cannot be panned either. This
design adds a visible zoom toolbar (Zoom out, Zoom in, Fit, Move) and a Move mode that lets one finger pan. Zoom is done
by making the cells bigger, not by scaling a picture, so hit testing, the 3D canvas and keyboard focus stay aligned. A
two-finger pinch is not part of this design (Non-Goals, Future Improvements).

Phase 5 is split into slices. 5a (accessibility pass) and 5b (tutorial) are done. This is slice 5d, the second of two
designs that follow them. The first, slice 5c (`phase-5c-colourblind-patterns.md`), covers colourblind patterns. The
build is in four stages: 1 layout and view maths with a measurement, 2 toolbar and zoom, 3 Move mode, 4 docs and checks.

## Terms

- **Overlay view:** the default view. A transparent grid of buttons sits over the three.js tray. The grid is squashed
  vertically by `SQUASH` (cosine of 25 degrees, about 0.906, in `src/scene/model/constants.ts`) to match the tilted tray.
- **Full view:** the 2D board with its own cell colours (fallback, `?flat=1`, tutorial). Zoom does not apply to it.
- **Board root:** the `overflow-auto` element in `Board.tsx` that is the scroll box, the `ResizeObserver` target and the
  holder of `rootRef`. On a 360 px phone it is about 328 px wide, because `GameScreen` pads the page by 16 px per side.
- **Cell unit (`oc`):** the cell width `trayLayout` computes at zoom 1: `rootW / (size + 1.2)` clamped to 32 to 44 px,
  where 1.2 is the two rims of 0.6 cell each around the grid. The canvas is `size + 1.2` cells wide.
- **Hit height:** the vertical size of a cell on screen, the cell width times `SQUASH` in overlay view.
- **Zoom:** a number from 1 to `ZOOM_MAX` that multiplies the cell unit. Zoom 1 is today's layout.
- **Move mode:** a toggle that makes touch and pen drags scroll the board instead of painting crumbs.
- **Press:** one pointer being down on a cell. The gesture machine in `src/game/gestures.ts` turns presses into taps,
  double taps, long presses (500 ms, `LONG_PRESS_MS`) and drags.
- **FR-12, FR-42, N-4:** requirement ids in `docs/srs.md`. FR-12: 44 px targets where the size allows, pan and zoom
  otherwise. FR-42: the camera is fixed and tilted. N-4: 60 fps on a mid-range phone for trays up to 16x16. N-4 is
  deferred as a phone measurement (Open Questions).

## The Problem

1. **Hit height is under 44 px for every tray in overlay view.** On a 328 px board root, the cell width is 44 px at 5x5
   and 6x6, 40 px at 7x7, 35.7 px at 8x8, 32.2 px at 9x9 and 32 px from 10x10 up. After the squash the hit height is
   39.9 px at 5x5 and 6x6, 36.3 px at 7x7, 32.3 px at 8x8, 29.1 px at 9x9 and 29.0 px from 10x10 up. The figures in
   `CLAUDE.md` and `plan.md` (about 40, 36, 32 and 29 px at 6x6, 7x7, 8x8 and 16x16) are rounded and miss 9x9; this
   design replaces them with the figures above.
2. **Trays wider than the screen cannot be reached by touch.** The canvas is at least `(size + 1.2) * 32` px wide, so
   10x10 (358 px) and larger overflow a 328 px root. The board root has `overflow-auto`, but the grid has `touch-none`
   (`Board.tsx`) so it can drag-paint, and `touch-none` also stops the browser from scrolling by touch. Only the rim
   outside the grid could scroll. Mouse users have scrollbars. Touch players cannot reach the clipped columns.
3. **The board root has no height cap, so it cannot scroll vertically.** Its height grows with its content. A vertical
   pan needs a height cap while zoomed.
4. **`ui-plan.md` promises "start zoomed in" for 9x9 and larger** with pinch and a reset button, and leaves the details
   open. This design departs from it: the board starts at zoom 1 and the player zooms (Decision 2), because starting
   zoomed hides most of a large tray and, at the real root width, buys almost nothing for the other sizes.

## Goals

- Let every touch player reach 44 px hit height on every tray size within two Zoom in taps, with no change to the 3D
  scene's camera (FR-42).
- Let a touch player reach every cell of a 16x16 tray on a 360 px phone with one finger and no multi-touch gesture
  (WCAG 2.2 criterion 2.5.1, Pointer Gestures, asks for a single-pointer alternative to multi-point gestures).
- Keep hit testing, the 3D canvas and the grid aligned at every zoom.
- While Move mode is on, a touch or pen drag never places a crumb or a cookie.
- Announce zoom changes to screen-reader users and keep keyboard focus visible when it moves off screen.
- No new dependency and no change to `src/engine/`.

## Non-Goals

- A free camera, orbit or tilt change (FR-42).
- Pinch zoom and two-finger pan. A pinch is unsafe next to the 500 ms long-press timer: a late second finger can place a
  cookie, and FR-21 says an undo does not return the life. It is listed under Future Improvements with its safeguards.
- Mouse wheel zoom or keyboard zoom shortcuts. Controls are buttons.
- Zoom in full view. The fallback, `?flat=1` and the tutorial keep today's layout.
- Remembering zoom across puzzles or reloads. The view resets for each puzzle.
- Changing tray sizes, tiers or cell clamps at zoom 1.
- Reducing the tilt squash on large trays. It changes the look.
- A toast or other message when a cell is touched in Move mode.

## Open Questions

- **Canvas size at zoom.** At `ZOOM_MAX` 2 the 16x16 overlay canvas is `17.2 * 64` = 1,101 CSS px wide and about 1,022
  px tall, up to 2,202 by 2,044 device pixels at the existing pixel-ratio cap of 2 (about 4.5 million pixels per
  frame). Stage 1 measures it with the p95 frame-time method in `docs/designs/3d-scene.md` (desktop, hardware GL, read
  through agent-browser; the method does not cover phones). Pass rule: p95 under 18 ms, the goal in that document. If
  16x16 at zoom 2 fails, lower `ZOOM_MAX` to 1.5625 (two steps; the lowest zoom that reaches 44 px at every size is
  1.517) and re-measure. If that also fails, stop and bring the result to the owner, because a viewport-sized canvas
  would be a different design. N-4 on a phone stays unmeasured and deferred.

## Critical User Journeys

### CUJ 1: Small tray, one tap

- **Given**: A 6x6 tray on a 360 px phone, overlay view, hit height 39.9 px.
- **When**: The player taps Zoom in once.
- **Then**: The zoom is 125 percent, the hit height is 49.8 px, and the board scrolls a little sideways because the
  canvas is wider than the root.

### CUJ 2: Large tray, one finger

- **Given**: A 16x16 tray on a 360 px phone.
- **When**: The player taps Zoom in twice, taps Move, drags the board with one finger, taps Move again and then paints
  crumbs.
- **Then**: The board scrolls while Move is on and no crumb or cookie is placed by the drag. With Move off the drag
  paints as before. A text label shows the zoom percentage (156 percent after two taps).

### CUJ 3: Keyboard player on a zoomed tray

- **Given**: A zoomed tray where only part of the grid is visible.
- **When**: The player presses an arrow key.
- **Then**: Focus moves to the next cell and the browser scrolls the focused cell into view.

## Decisions

All decisions are settled. The SRS and document edits below need the owner's sign-off before they are made.

1. **Zoom changes the layout, not a transform.** `trayLayout(size, rootW, overlay, zoom = 1)` gains a fourth argument.
   In the overlay branch the cell width becomes `oc * zoom`, and the grid width, the canvas width and height, and the
   rim padding all follow. The non-overlay branch ignores `zoom`. The three.js canvas is resized by its own
   `ResizeObserver` and `cameraFit`, so it stays crisp and aligned. A CSS `scale` would blur the canvas, leave the
   scroll extents at the old size, and put three coordinate spaces under `document.elementFromPoint`.
2. **The board starts at zoom 1 and the player zooms.** There is no default-zoom rule. The measured table (Problem 1)
   shows every size reaches 44 px hit height within two steps of 1.25: 5x5 to 7x7 in one (49.8 and 45.3 px at 6x6 and
   7x7), 8x8 and up in two (1.5625 gives 50.5 px at 8x8, 45.5 px at 9x9, 45.3 px at 10x10 and up). A start zoom would
   change only two sizes and hide most of a large tray.
3. **The toolbar is shown in overlay view only.** In overlay view the hit height at zoom 1 is under 44 px for every
   size, so every overlay game gets the toolbar. Full view has none.
4. **Zoom range and steps.** `ZOOM_MAX` is 2 and `ZOOM_STEP` is 1.25. Zoom in multiplies and Zoom out divides by
   1.25, then the result is rounded to two decimals and clamped to 1 to `ZOOM_MAX`. The buttons are disabled at the
   limits, and focus moves to the other zoom button when the pressed one becomes disabled. Fit sets zoom 1 and scrolls
   to the top left. The percentage label is `Math.round(zoom * 100)` followed by `%`, relative to zoom 1.
5. **Pan uses native scrolling.** The board root already has `overflow-auto`. While zoom is above 1 the root also gets a
   height cap (`max-h-[70svh]`) and `overscroll-contain`, so it scrolls vertically inside the page and a drag at the
   edge does not scroll the page behind it. At zoom 1 the root keeps today's classes. Mouse users keep scrollbars.
   After a zoom change the visible centre stays on the same tray point: the pure function `scrollAfterZoom` converts the
   scroll offsets to a fraction of the old scroll extent and applies it to the new extent (Technical Plan).
6. **Move mode is the single-pointer pan.** A toggle button in the toolbar (`aria-pressed`) swaps the grid's
   `touch-none` for `touch-pan-x touch-pan-y`. While it is on, `handleCellPointerDown` returns early for every pointer
   whose type is not `mouse`, so touch and pen drags scroll and never paint. `Cell` sets no `touch-action` of its own,
   so the grid class decides. Mouse pointers still paint. Turning Move mode on or off calls the existing
   `cancelGesture`. There is no toast: the pressed button shows the state, and a player who touches a cell in Move mode
   sees the board scroll, not a mark.
7. **The toolbar is a group above the tray.** `role="group"` with the label "Tray view", four buttons of at least
   44 px (`min-h-11 min-w-11`: Zoom out, Zoom in, Fit, Move) and an `output` element with the percentage. The `output`
   announces changes politely. `GameScreen` has its own `role="status"` live region for action results; the two do not
   share text, so a zoom step is announced once.
8. **View state lives in `GameScreen`, so it survives pause.** `GameScreen` holds `view: { zoom: number; moveMode:
   boolean }` in `useState`, passes `view` and `onViewChange` to `Board`, and resets it when the puzzle changes. `Board`
   is unmounted while the game is paused (`{!paused && <Board />}`, and opening Settings pauses), so state inside
   `Board` would be lost on every pause. `GameScreen` already uses the "adjust state while rendering" pattern for
   `prevPaused`; it uses the same pattern for a `prevPuzzleKey` equal to `${game.tier}:${game.level}`. `TutorialScreen`
   passes neither prop, so `Board` shows no toolbar and uses zoom 1 there. There is no store, no storage key and no
   change to FR-39 (the saved game).
9. **The toolbar sits outside the scroll root.** `Board` returns a wrapper `div` (`flex flex-col gap-2`) holding the
   toolbar, then the existing root `div` with `ref={rootRef}`. The root, the content `div` and the grid keep their
   current structure, so `grid.parentElement` is still the content `div` and the `ResizeObserver` still measures the
   scroll box.
10. **The view maths is pure.** A new `src/scene/model/trayView.ts` holds `ZOOM_MAX`, `ZOOM_STEP`, `stepZoom` and
    `scrollAfterZoom`, next to `trayLayout.ts`, so it follows the rule that this folder is pure TypeScript. `Board`
    already imports `trayLayout` and `SQUASH` from there.

### SRS and document change list (needs owner sign-off)

- `docs/srs.md` FR-12 (line 58): State the 44 px target as hit height in overlay view, say it is reached by zooming
  (toolbar, two steps at most), and add the single-pointer Move mode. Say the camera stays fixed (FR-42).
- `docs/ui-plan.md` section 4 line 120 (`touch-action: none`) and lines 155 to 157 ("start zoomed in", pinch): replace
  with the start-at-1 rule, the toolbar and Move mode. Add the manual checks below.
- `docs/plan.md` lines 106 to 107: replace the hit-height figures with the table in Problem 1, and remove zoom and pan
  from the deferral list.
- `CLAUDE.md`: Status line, the deferral list (pan and zoom, FR-12 44 px hit height), the corrected figures, and the new
  files in the directory map (`src/scene/model/trayView.ts`, `src/components/TrayViewControls.tsx`).

## Technical Plan (Proposed Architecture)

```text
GameScreen: view { zoom, moveMode }  (reset when puzzle changes)
   │ view, onViewChange
   ▼
Board (wrapper)
   ├─ TrayViewControls (overlay view only): Zoom out, Zoom in, Fit, Move, "156%"
   └─ root div ref={rootRef} (scroll box; max-h cap while zoom > 1)
        └─ content div ─ canvas wrapper, grid (touch-none | touch-pan-x touch-pan-y)
trayLayout(size, rootW, overlay, zoom) ─> cellPx, grid, canvas sizes ─> grid style, canvas wrapper
```

### Layout

`trayLayout` takes a fourth argument `zoom` (default 1). In the overlay branch `cellPx = oc * zoom`, `gridPxW`,
`gridPxH`, `rimPx`, `canvasW` and `canvasH` follow from it (the canvas is `(size + 1.2) * cellPx` wide). The non-overlay
branch is unchanged. Existing callers pass three arguments and get the old results. `Board` passes
`isOverlay ? view.zoom : 1`. `Board` always sets `--tray-min` and `--tray-max` to `layout.gridPxW` while the view prop
is present and zoom is above 1, so the grid width matches the layout exactly; at zoom 1 and without a view the current
values stay. The content `div`'s `minWidth` (canvas width) and the canvas wrapper's centring stay as they are: when the
content is wider than the root, the root scrolls and the wrapper stays centred in the content.

### Scene

No code change is planned. `TrayScene` observes its wrapper and refits the camera. Stage 1 confirms it by a manual check
at sizes 9, 12 and 16 at zoom 1.25, 1.5625 and 2: the grid and the canvas lines stay aligned.

### Toolbar

A new component `TrayViewControls` renders the group from props: `zoom`, `maxZoom`, `moveMode` and callbacks
`onZoomIn`, `onZoomOut`, `onFit`, `onToggleMove`. It is presentational, uses Tailwind utilities, `min-h-11 min-w-11`
buttons and the ring `focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus` that
`HintBar.tsx` and `Hud.tsx` already use (the colour token `--color-focus` is in `src/index.css`). Button labels live in
`src/lib/text.ts` with the other UI strings.

### Scrolling after zoom

`scrollAfterZoom(scroll, viewport, before, after)` takes `scroll: { left; top }`, `viewport: { w; h }` and the scroll
extents `before` and `after` as `{ w; h }`, and returns `{ left; top }`. Per axis:
`(scroll + viewport / 2) / before * after - viewport / 2`, clamped to 0 up to `max(0, after - viewport)`. The extent is
the root's `scrollWidth` and `scrollHeight`, so the rim padding and the centred content are already included. When the
content did not overflow before, the extent equals the viewport and the formula centres the tray. `Board`'s zoom
handlers read the root's `scrollLeft`, `scrollTop`, `clientWidth`, `clientHeight`, `scrollWidth` and `scrollHeight` into
a ref before calling `onViewChange`, and a layout effect keyed on the zoom reads the new `scrollWidth` and
`scrollHeight` and sets `scrollLeft` and `scrollTop`. Fit skips the formula and sets both to 0.

### Keyboard

`moveFocus` already calls `focus()`, which scrolls the cell into view by default. No extra scroll call is added. jsdom
does not scroll, so CUJ 3 is checked by hand, and a test checks only that focus moves.

## Alternatives Considered

- **CSS `transform: scale()` on a wrapper holding the canvas and the grid.** Pros: tiny change, one coordinate change.
  Cons: blurs the WebGL canvas, leaves the scroll extents at the unscaled size so panning breaks, and puts a third
  transform under `elementFromPoint`. Rejected: layout-based zoom avoids all three.
- **Move the three.js camera.** Pros: no canvas resize. Cons: the transparent grid has to be re-derived against the
  camera, and FR-42 says the camera is fixed. Rejected.
- **Reduce the tilt on large trays.** Pros: no controls. Cons: changes the look by tier, retunes `cameraFit`, and does
  nothing for width. Rejected.
- **A start zoom (`z0`) that reaches 44 px.** Pros: no tap for small trays. Cons: with the canvas width and the real
  328 px root it applies to only 5x5 and 6x6 and fits 6x6 only barely, and it needs a state that depends on the root
  width, which is 0 on the first render. Rejected: start at 1 (Decision 2).
- **"Magnet" zoom that opens a lens under a held finger.** Pros: no controls. Cons: collides with long press, double
  tap and drag painting, and with the browser's double-tap zoom. Rejected.
- **Pinch and two-finger pan.** Pros: familiar. Cons: no single-pointer alternative on its own, and a late second
  finger can fire a long-press cookie that undo cannot refund (FR-21). Deferred: see Future Improvements.
- **Pan arrows or a pan gutter instead of a Move toggle.** Pros: no mode to forget. Cons: a gutter costs scarce width on
  a 360 px phone, and arrows pan slowly. Deferred: Move already provides the single-pointer alternative.
- **Zoom controls only when the tray does not fit the width.** Cons: every overlay tray misses 44 px height, so width is
  the wrong test. Rejected.
- **A store or storage key for the zoom.** Rejected: a per-puzzle view setting does not need persisting.

## Risks and Mitigations

- **Canvas size at high zoom.** See Open Questions. Mitigation: the stage 1 measurement and the `ZOOM_MAX` fallback.
- **Layout drift.** The grid and the canvas must stay the same width at every zoom. Mitigation: unit tests of
  `trayLayout` at several zoom values and a manual check at sizes 9, 12 and 16.
- **Move mode left on.** A player could forget it and wonder why touch does nothing. Mitigation: the toggle shows
  `aria-pressed` and a visible pressed style, and the view resets on a new puzzle.
- **Pen in Move mode.** `touch-action: pan-x pan-y` applies to pen as well, so the browser takes a pen drag. Mitigation:
  Move mode ignores pen presses too (Decision 6); a mouse still paints.
- **Rotation or resize while zoomed.** The zoom stays; the toolbar always shows in overlay view, so Fit is always
  reachable. The scroll offsets are clamped by the browser.
- **Height cap on a short screen.** `70svh` plus the HUD and toolbar may leave little room on a very short phone.
  Mitigation: the manual check at 360 by 640 px.
- **Rollback.** There is no stored data, so rollback is a plain revert.
- **Security and scalability.** No security impact. Scalability is the canvas-size risk above.

## Future Improvements

- Two-finger pinch and pan. It needs a `pinching` guard that blocks new presses until all touches lift, window-level
  pointer listeners so a lift outside the root is seen, a decision on late long-press cookies (FR-21), and its own
  design.
- Remember a per-tier zoom, and mouse wheel zoom.
- A larger `ZOOM_MAX` once N-4 is measured on a phone.

## Detailed Implementation Plan

Build order. After each stage, `npm run lint`, `./node_modules/.bin/tsc -b` and `npx vitest run` must pass.

1. **Layout and view maths, with a measurement.** The `trayLayout` zoom argument, `trayView.ts`, their tests, and the
   alignment and canvas-size check from Open Questions.
2. **Toolbar and zoom.** `TrayViewControls`, `Board` view props and layout, scroll after zoom, `GameScreen` state, text
   strings.
3. **Move mode.** The class swap, the pointer-type guard, `cancelGesture` on toggle.
4. **Docs, manual checks, bundle gate.** Edit the documents only after the owner signs off the change list.

### Target Files to Create/Modify

#### 1. `src/scene/model/trayLayout.ts` (Modify) and `src/scene/model/trayLayout.test.ts` (Modify)

- **Scope:** `trayLayout(size, rootW, overlay, zoom = 1)`. Tests: unchanged results at zoom 1; in overlay view the cell
  width scales by `zoom` and the grid, canvas and rim scale together; hit height is `cellPx * SQUASH`; the non-overlay
  branch ignores `zoom`. Existing three-argument calls stay valid.

#### 2. `src/scene/model/trayView.ts` (Create) and `src/scene/model/trayView.test.ts` (Create)

- **Scope:** `ZOOM_MAX = 2`, `ZOOM_STEP = 1.25`, `stepZoom(zoom: number, dir: 1 | -1): number` (multiply or divide, round
  to two decimals, clamp to 1 and `ZOOM_MAX`) and `scrollAfterZoom` as in the Technical Plan. Tests: the ladder 1, 1.25,
  1.56, 1.95, 2 going up and back to 1 going down; clamps at both ends; `scrollAfterZoom` keeps the centre when the
  extent doubles, centres a tray that did not overflow before, and clamps at the edges.

#### 3. `src/components/TrayViewControls.tsx` (Create) and `src/components/TrayViewControls.test.tsx` (Create)

- **Scope:** the group, four buttons and the `output`, as in the Technical Plan. Tests: roles and names, callbacks,
  `aria-pressed` on Move, Zoom out disabled at 1, Zoom in disabled at `ZOOM_MAX`, percentage text (`125%`).

#### 4. `src/lib/text.ts` (Modify)

- **Scope:** add the toolbar label and the four button labels next to the other strings.

#### 5. `src/components/Board.tsx` (Modify) and `src/components/Board.test.tsx` (Modify)

- **Scope:** add optional props `view?: TrayView` (`{ zoom: number; moveMode: boolean }`, type exported from
  `trayView.ts`) and `onViewChange?: (view: TrayView) => void`. Return the wrapper from Decision 9. Render the toolbar
  only when both props are present and the view is overlay. Pass `isOverlay ? view.zoom : 1` to `trayLayout`. Set
  `--tray-min` and `--tray-max` as in the Technical Plan. Add the height cap and `overscroll-contain` to the root while
  zoom is above 1. Swap `touch-none` for `touch-pan-x touch-pan-y` in Move mode. In `handleCellPointerDown`, return
  early when Move mode is on and `event.pointerType !== 'mouse'`. Call `cancelGesture()` when Move toggles. The scroll
  handling is in the zoom handlers and a layout effect. Tests (using `visuals="overlay"` and `setResizeWidth(328)`):
  no toolbar without `view`, with `view` in full view, or in the tutorial; the toolbar with `view` in overlay view;
  `--tray-min` equals the grid width at zoom 1.25; Move swaps the touch class and blocks a touch press; Fit resets the
  zoom and scroll. The existing tests at about lines 269 and 320 pass unchanged because they pass no `view`.

#### 6. `src/components/Board.pointer.test.tsx` (Modify)

- **Scope:** in Move mode a pointer event with `pointerType: 'touch'` (and one with `'pen'`) does not call `onCrumb` or
  `onCookie`, and a `'mouse'` event still does; with Move off a touch drag paints as before. Pass `pointerType`
  explicitly, as the existing polyfill near lines 9 to 25 supports. Add a negative assertion that the grid lacks
  `touch-none` while Move is on (the existing assertion at about line 102 keeps checking `touch-none` and `select-none`
  at default).

#### 7. `src/components/screens/GameScreen.tsx` (Modify) and `src/components/screens/screens.test.tsx` (Modify)

- **Scope:** `GameScreen` holds the `view` state above the `game === null` early return (a `prevPuzzleKey` of
  `${game.tier}:${game.level}`, or an empty string when there is no game), resets it on change with the same pattern as
  `prevPaused` (about lines 55 to 59), and passes `view` and `onViewChange` to `Board` (about line 195). Tests, using
  the `TrayScene` stub from `src/test/traySceneStub.tsx` and `setResizeWidth(328)` as the existing overlay tests do: the
  toolbar shows in overlay view and not in full view; Zoom in changes the percentage to `125%`; the view survives
  opening and closing Settings (which pauses); the view resets when a new puzzle starts. `TutorialScreen.tsx` (about
  line 63) and `src/App.flow.test.tsx` need no change.

#### 8. Documents (Modify)

- **Scope:** `docs/srs.md`, `docs/ui-plan.md`, `docs/plan.md` and `CLAUDE.md`, as in the change list above, only after
  owner sign-off. `ASSETS.md` is not touched: no asset is added, and that file does not exist yet.

### Verification Plan

- **Build:** run `npm run build`, then `npm run check:bundle`. Check that the initial chunk stays under 450 kB gzip and
  grows by less than 2 kB over the 100.82 kB recorded in `CLAUDE.md`. Record the pre-change size first.
- **Tests:** `npx vitest run`.
- **Lint and format:** `npm run lint` and `./node_modules/.bin/prettier --check .`. Markdown is checked with
  `npx markdownlint-cli2` through `npx` (it is not a project dependency).
- **Manual, phone width (360 px viewport, 328 px root):** verify that the toolbar shows at 6x6, 9x9, 12x12 and 16x16,
  that two Zoom in taps reach a hit height of at least 44 px at every size, that at 16x16 every cell is reachable with
  one finger through Move, and that the canvas stays aligned with the cells at zoom 1.25, 1.5625 and 2.
- **Manual, accessibility:** verify that keyboard arrows scroll the focused cell into view when zoomed, that a screen
  reader announces the percentage once per step, and that Move shows as pressed.
- **Manual, 200 percent browser zoom and a 360 by 640 px viewport:** verify that the toolbar does not overlap the tray
  and the capped board root still scrolls.
- **Manual, frame time (stage 1):** measure p95 frame time at 16x16, zoom 2, with the method in
  `docs/designs/3d-scene.md`; the pass rule and the fallback are in Open Questions. A real-phone run is recorded
  only; it does not gate this design.

<!-- Provenance: initial structural drafting via EGM; revised after review, 2026-12-02. -->
