# Crumb Tray 3D Scene (Phase 4)

* **Author:** greenJIS
* **Status:** Approved
* **Date:** 2026-12-01

--------------------------------------------------------------------------------

## Overview

Phase 4 adds a three.js scene that draws the baking tray, the dough patches, cookies, crumbs and win sprinkles. The
scene is output only: it reads the current game state and draws it. The flat board built in phase 3 stays on screen on
top of the canvas and keeps all input (tap, drag, keyboard) and all accessibility (grid roles, labels). The scene loads
lazily. The game is playable on the flat board before the 3D code arrives, and stays playable if 3D fails.

The camera is orthographic because a transparent flat board cannot sit over a perspective-tilted tray (Alternative B).

### Terms

* **FR-41, FR-42, A4, N-4, N-5, FR-12, FR-36, FR-43**: ids in `docs/srs.md`. FR-41 asks for a 3D tray with cookies and
  crumbs. FR-42 asks for a fixed camera with no orbit. A4 assumes a real three.js scene. N-4 is 60 fps on a mid-range
  phone. N-5 is the initial bundle limit plus a loading screen. FR-12 is the 44 px cell target. FR-36 lists the
  settings. FR-43 is region patterns.
* **`REGION_HEX`**: the region colour table in `src/components/regionStyles.ts`.
* **`regionEdges`**: the region border query in `src/game/core.ts`.
* **Owner**: the project owner (greenJIS), who runs the phone checklist and takes the decisions in Decisions.
* **agent-browser**: an external CLI used for the real-browser check. It is not a repository dependency.
* **`phi`**: the camera tilt. In code it is the constant `TILT_RAD`.

## Problem Statement

The game today is a flat grid of coloured buttons. The requirements (FR-41, FR-42, assumption A4) ask for a real
three.js scene with a tilted camera, 3D cookies, crumb piles and a sprinkle animation on a win. Three facts from the
current code make the obvious approach ("make the flat board transparent and put a canvas under it") fail:

1. A flat square grid cannot line up with a perspective-tilted tray. Far rows draw smaller than near rows, so taps and
   the picture would disagree, most of all at 16x16.
2. `Cell.tsx` paints an opaque region colour and draws cookie, crumb and locked marks as page elements. They would
   cover the scene.
3. The store does not say what just happened. `lastEvent` is cleared by every crumb, undo and hint action, and a wrong
   cookie becomes a locked crumb at once, while the rules say it happens "after a short animation".

The proposed solution: an orthographic camera tilted by an angle `phi` of 25 degrees (at most 35) from straight down,
with
the flat board squashed vertically by `cos(phi)` so both layers share one tray rectangle. The board gets an overlay
variant that keeps borders, focus ring, hint and conflict rings and labels but drops fills and marks. Animations are
derived by comparing the previous and next `cells` array. The scene never reads the store, never handles pointer
events, and any failure drops back to the opaque flat board.

## Goals

* The scene renders the tray, dough patches in the 16 region colours from `REGION_HEX`, cookies with a static face,
  crumbs, locked crumbs and win sprinkles, all built in code. There are no model or texture files, so there are no
  assets to record.
* The camera is orthographic and fixed, with `phi` of 25 degrees (FR-42 allows at most 35) and no orbit. One pure
  function,
  `trayLayout`, gives the tray rectangle to both the scene and the overlay, so they read the same numbers.
* Four animations run: cookie squish-in, crumb settle, wrong-cookie wobble then crack, and win sprinkles. Under
  `prefers-reduced-motion` movement takes zero time: a wrong cookie becomes the locked crumb at once, and a win shows
  the sprinkles at their end positions with no modal delay.
* `Board` and `Cell` get a `visuals: 'full' | 'overlay'` variant. `GameScreen` switches to `overlay` only after the
  scene reports its first frame.
* The game must fall back to the opaque flat board, with a short message, in each of four failure cases: WebGL
  unsupported, chunk fails to load, context lost while playing, scene throws. A `?flat=1` URL parameter forces the flat
  board.
* Initial JavaScript stays under 450 kB gzip (N-5). A script records the baseline, fails above 450 kB, and fails if
  `three` is reachable from the entry chunk. Estimate for the scene chunk: under 250 kB gzip, printed by the script.
* No frames render while the scene is idle: `frameloop="demand"`, with frames requested only while a tween runs.
* At 16x16, p95 frame time is under 18 ms during a stress run on the owner's desktop with hardware GL. The run uses a
  fixed-seed 16x16 Master puzzle from `generatePuzzle`, an auto-crumb burst, a wrong cookie and the win sprinkles. Frame
  time is the `requestAnimationFrame` delta, read through agent-browser. SRS N-4 (60 fps on a mid-range phone) is not
  measured in this phase (see Decisions 2).
* An agent-browser run plays a full Easy game from a solver-derived move list, includes one deliberate wrong cookie,
  reaches the win modal and logs no console errors. The same run with WebGL disabled ends on the flat board with the
  message.
* Easy and Medium (up to 8x8) are run on the owner's phone at 360 px, with `?flat=1` as the control. The owner decides
  against the 32 px vertical hit height bar (Decisions 1).

## Non-Goals

* Raycasting or any pointer handling in the scene. Input stays on the flat board and `src/game/gestures.ts`.
* Changes to `src/engine/` (except the import attributes in Decisions 4), the stores, game rules, or the
  `crumbtray:*:v1` storage keys.
* External models and textures, zoom and pan, High/Low quality setting, FR-43 region patterns, bitten-heart
  animation, loading screen, a reduce-motion setting, a service worker, cookie blink or smile.
* A 44 px hit height. The squash cuts the vertical hit height of a cell on a 360 px phone to about 36 px at 7x7, 32 px
  at 8x8 and 29 px at 16x16 (derivation in Decisions 1), all under the 44 px target of FR-12. The shortfall is
  recorded as a known deferral until zoom and pan exist.
* SRS items this phase does not meet: N-5 loading screen, N-4 and FR-36 quality setting and phone frame rate, FR-36
  reduce-motion setting, FR-43 patterns. How they are recorded is Decisions 2.
* Playwright or any new browser-test dependency.

## Decisions

The owner delegated these four choices to the author on 2026-12-01 ("your rec"). They are settled for this phase.

1. **Tilt: 25 degrees.** A cell on a 360 px phone is at most 44 px wide, because `Board` caps cells at `size * 44`. In
   `overlay` the rim takes `0.6` cell units on each side of the 328 px grid width, so a cell is `328 / (size + 1.2)`
   wide: 44 px at 6x6 (capped), 40 px at 7x7, 36 px at 8x8, and the 32 px minimum at 16x16. The vertical hit height is
   that width times `cos(phi)`. At 35 degrees it is about 36, 33, 29 and 26 px. At 25 degrees it is about 40, 36, 32
   and 29 px. The tilt is 25 degrees (`TILT_RAD`), so 6x6 to 8x8 reach a 32 px vertical hit height. "Pass" in the phone
   checklist means at least 32 px vertical hit height up to 8x8. 16x16 stays at about 29 px and is a recorded deferral.
   FR-42 allows up to 35 degrees, so 25 degrees is within it. A size-dependent tilt and a smaller rim were not chosen:
   they add per-tier camera and layout cases for a gain the owner's phone check can reveal first.
2. **SRS: amend and list the deferrals.** This phase amends `docs/srs.md` N-5 to say the initial bundle limit holds and
   the loading screen is dropped (the flat board is the first paint), and lists the unmet items as deferred in
   `docs/plan.md`: N-4 phone frame rate and quality setting, FR-36 reduce-motion and quality settings, FR-43 patterns,
   FR-12 44 px hit height with the squash. SRS section 15, item 1 requires each unmet FR to be listed as deferred in
   `plan.md`.
3. **Layout shift: accept and state it.** The content div changes height when the board flips between `full` and
   `overlay`, so the controls below it move by about 9% of the grid height on entry to a game, after a resume, and when
   the scene fails. Keeping the scene mounted or reserving the height were not chosen: the first removes the shift only
   for a new puzzle, the second leaves a gap when the scene fails.
4. **Solution script: add JSON import attributes.** Add `with { type: 'json' }` to the three imports in
   `src/engine/seedbank.ts` and set `resolveJsonModule` in `tsconfig.node.json`. This changes one engine file's import
   syntax and not its behaviour. It is the one exception to "no change under `src/engine/`", and Phase 1 includes it.

## Critical User Journeys (CUJs)

### CUJ 1: Play an Easy game in the 3D scene

* **Given**: A fresh browser profile on a WebGL-capable device, and the Easy tier at level 0.
* **When**: The player starts Easy and places cookies and crumbs by tap, drag or keyboard.
* **Then**: The flat board is playable at once. When the scene's first frame is drawn, the board turns transparent and
    the tray, dough, cookies and crumbs appear aligned under the cells. A correct cookie squishes in, a wrong cookie
    wobbles, cracks and leaves a locked crumb, and the last cookie triggers sprinkles and then the win modal.

### CUJ 2: WebGL is unavailable or fails

* **Given**: WebGL is disabled, or the chunk fails to load, or the context is lost mid-game, or the scene throws.
* **When**: The player starts or continues a game.
* **Then**: The opaque flat board shows with the message in `SCENE_FALLBACK_TEXT`. Every rule and input still works. A
    lost context is retried on restore. The other failures last for the session.

### CUJ 3: Reduced motion

* **Given**: The player prefers reduced motion.
* **When**: A wrong cookie is placed, or the game is won.
* **Then**: Movement takes zero time. The wrong cookie becomes the locked crumb at once. A win shows the sprinkles at
    their end positions and the win modal opens with no delay.

### CUJ 4: Pause

* **Given**: A game is running with the scene showing.
* **When**: The player pauses and then resumes.
* **Then**: Pausing unmounts the scene and hides the board. After the resume the board shows in `full` mode until the
    scene draws its first frame again.

### CUJ 5: Rollback

* **Given**: The page opens with `?flat=1`.
* **When**: The player starts a game.
* **Then**: The flat board shows in `full` mode and the scene chunk is never downloaded.

## Proposed Architecture

### Layers

The player sees two stacked layers inside the `Board` content div: the canvas below and the flat grid above. `Board`
has two nested elements. The root (`overflow-auto`) scrolls. The content div inside it is `relative`, holds both layers
and has its size from `trayLayout`. The canvas has `pointer-events: none`, `aria-hidden` and `tabIndex={-1}`. All focus
and all pointer events stay on the grid cells.

```text
GameScreen (selects cells, puzzle, status, paused; reads ?flat and matchMedia; owns sceneReady, sceneFailed)
  |
  +-- Board root  (overflow-auto, scrolls)
        |
        +-- content div  (relative, size from trayLayout)
              |-- canvas slot: <SceneLayer/>  (built by GameScreen, passed as the `canvas` prop)
              |      lazy, Suspense fallback null, ErrorBoundary, canvas pointer-events none
              |      TrayScene.tsx  <- entry; with render/* the only code importing three / @react-three/*
              |        model/   pure TS: diffCells, timelines, cameraFit, trayLayout, scatter
              |        render/  Tray, Dough, Cookie, Crumbs, Sprinkles (instanced meshes)
              |-- grid (role=grid, scaleY(squash) in overlay mode)   <- all input, focus, labels
```

### Camera and alignment

The camera is orthographic and looks at the tray centre from a direction tilted `phi` from straight down, with `phi` a
single constant (`TILT_RAD`) of 25 degrees (FR-42 allows at most 35). For a flat tray plane an orthographic tilt
leaves x unchanged and
scales y by `cos(phi)`, exported as `SQUASH`. The grid is therefore drawn with `transform: scaleY(squash)` and
`transform-origin: top`. Browsers hit-test through CSS transforms, so `elementFromPoint` drag painting in `Board.tsx`
should keep working. This is to be confirmed on Safari on a phone, the same caveat that rules out `matrix3d` in
Alternative B.

The pure function `trayLayout(size, rootW, overlay) -> { cellPx, gridPxW, gridPxH, rimPx, canvasW, canvasH }` is the
one source for both layers. `rootW` is the width of the `Board` root, measured with a `ResizeObserver` on the root. In
`full` mode `cellPx = clamp(rootW / size, 32, 44)` as today, there is no rim and no squash, so `full` is exactly the
phase 3 board. In `overlay` mode `cellPx = clamp(rootW / (size + 2 * RIM), 32, 44)`, `rimPx = RIM * cellPx` and the grid
is squashed: `gridPxH = gridPxW * SQUASH`. In both modes `gridPxW = cellPx * size`. A CSS transform does not change
layout size, so `Board` applies `gridPxH` as the content div height. Before the first measurement `rootW` is 0 and
`trayLayout` returns the `full` layout with `cellPx = 32`, and `Board` skips the canvas slot. jsdom also gives
`rootW = 0`.

The canvas is a child of the content div, `absolute`. Its size is the camera's viewport, always computed from the
overlay cell size `oc`: `canvasW = (size + 2 * RIM) * oc` and `canvasH = ((size + 2 * RIM) * SQUASH + 2 *
max(TRAY_THICKNESS, COOKIE_HEIGHT) * sin(phi)) * oc`. The extra height is taken symmetrically (twice the taller of
tray thickness and cookie height) so the tray
footprint, and with it the grid, is centred vertically in the canvas without shifting `target`. This is the same world
width and height that
`cameraFit(size, canvasW, canvasH) -> { zoom, position, target, near, far }` fits, so zoom is width-bound and the tray
lines up with the grid. The camera uses cell = 1 world unit, a rim of 0.6, tray thickness 0.25 and cookie height 0.45.
`target` is the tray centre, `position` is `size * 2` from it along the tilt direction, `near` is 0.1 and `far` is
`size * 6`. While the board is still in `full`, the opaque board covers the canvas. In `overlay` the content div adds
`rimPx` padding left and right and `rimPx * SQUASH` above, and the grid keeps `mx-auto`, `max-w-(--tray-max)` and
`min-w-(--tray-min)` inside it. Nothing about the `scaleY` flip is measured: `canvasH` is computed. The canvas scrolls
with the content div, so no scroll sync is needed. At 16x16 on a 360 px phone the grid scrolls horizontally (cells keep
the 32 px minimum), and the squash makes the vertical hit height about 29 px. That is the recorded deferral.
`trayLayout` is tested at sizes 5, 10 and 16 and with `rootW = 0`. `cameraFit` is tested at those sizes and at several
aspect ratios.

Two visible costs are accepted and stated here. Cookies stand up to 0.45 cell units above the tray plane, so on screen
they sit up to `0.45 * sin(phi)` (about a fifth of a cell at 25 degrees) above the footprint of the cell that takes
the tap. At the flip the cell width changes from `rootW / size` to `rootW / (size + 2 * RIM)` (about 13% narrower at 8x8
on 360 px) and the content div gets shorter, so the controls below the board shift each time the scene mounts: on entry
to a game, after a resume, and when the scene fails. Decisions 3 accepts this.

### Overlay variant

`Board` and `Cell` take `visuals: 'full' | 'overlay'`, default `'full'`. In `overlay`:

* `Cell` drops the `bg-region-N` fill and the three mark spans (crumb, cookie, locked).
* `Cell` keeps the region-edge borders, `data-*` attributes, `aria-label`, the focus outline, the hint ring and the
  conflict ring. The drag tint changes from `brightness-90` to a translucent cocoa wash, because a brightness filter
  does nothing on a transparent cell.
* Hint and conflict rings must reach a 3:1 contrast ratio (the WCAG target for non-text UI) over every colour in
  `REGION_HEX`. The owner checks this by hand with a contrast tool during the phone checklist.

`GameScreen` starts in `full`. The board is in `overlay` only while `sceneReady && !paused && !sceneFailed` is true.
`sceneReady` is state that the scene's `onFirstFrame` sets and `onFailure` clears. `SceneLayer` sits in the `!paused`
branch, so pausing unmounts it. To keep a stale `sceneReady` from showing a transparent board after a resume,
`GameScreen` also clears it when `paused` changes, using the "adjust state while rendering" pattern, not an effect.
After
a resume the board shows `full` until the next first frame. A new puzzle started from the Win modal keeps `GameScreen`
and `SceneLayer` mounted, so `sceneReady` stays true and the scene redraws from `sceneKey`. When `visuals` changes while
a drag is active, `Board` cancels the drag through its existing cancel path, because the grid geometry changes under the
finger.

### Data flow

`TrayScene` takes only props: `cells`, `regions`, `size`, `status`, `reducedMotion`, `sceneKey` (`${tier}:${level}`),
`seed` (`levelSeed(tier, level)`, a number), `hidden`, `onFirstFrame`, `onFailure` and `onRestored`. `GameScreen` keeps
its existing whole-`game` subscription, because the header, hints, modals and `Board` use it, and the timer replaces
`game` every second. This phase adds three selectors (`game.cells`, `game.puzzle`, `game.status`) for the scene props.
`tick` spreads `game` but keeps `cells` and `puzzle` by reference (`gameStore.ts:370`), so those props stay stable.
`TrayScene` and `SceneLayer` are wrapped in `React.memo`, and the three callbacks are `useCallback`, so the scene does
not re-render on a tick. `Board` still re-renders each tick, which is the phase 3 cost. Scene files never import a
store.

### Animation from diffs

The pure function `diffCells(prev, next, prevKey, nextKey) -> Transition[]` returns transitions of kind `cookieIn`,
`crumbIn`, `wrong` or `instant`, each with its cell and a stagger `order`. Rules:

* A null `prev` or a changed key (`prevKey !== nextKey`, a new puzzle) returns `instant` for everything. Retry keeps the
  same key and snaps through the removal rule below. Resume remounts the scene, so `prev` is null.
* Per cell: empty to cookie and crumb to cookie return `cookieIn`. Empty to crumb returns `crumbIn`. Empty, crumb or
  cookie to locked returns `wrong`. Every other change returns `instant`, including any change to empty.
* If one action changes several cells (a cookie plus its auto-crumbs), the diff animates one cookie or `wrong` cell, the
  lowest cell index if there are several, plus at most `MAX_STAGGERED_CRUMBS = 24` staggered crumbs in cell order. The
  rest are `instant`.
* A diff cannot tell causes apart. An undo that restores a removed cookie, and a cookie placed by a hint, play
  `cookieIn` like a normal placement. This is accepted, and it is the same limit that rules out Alternative F.
  Removals snap.
* On `wrong` the scene draws a ghost cookie on that cell for `WRONG_GHOST_MS = 600` ms (wobble for `WOBBLE_MS`, then
  crack), hides the locked crumb in the scene during that time, then shows it. The ghost is scene-local, and the page
  label already says "locked" during the ghost.
* Win sprinkles start only on an observed `playing` to `won` change while the scene is mounted. Mounting with `won`
  fires nothing. `SPRINKLE_COUNT = 120` instanced particles live `SPRINKLE_LIFE_MS = 2500` ms, with positions from the
  engine `prng.ts` seeded by `seed = levelSeed(tier, level)`. Never `Math.random`. A change of `sceneKey` clears the
  sprinkles.
* A tween is one running timeline: a `cookieIn`, `crumbIn`, `wrong` or sprinkle burst whose elapsed time is below its
  duration. Timelines are pure functions of `(t, reducedMotion)`. With reduced motion they return the end state at
  `t = 0`: `wrong` ends as the locked crumb with no ghost, and the sprinkles are drawn at their end positions and stay
  until the modal closes, the scene unmounts or `sceneKey` changes.

`GameScreen` delays rendering `WinModal` by `SPRINKLE_INTRO_MS = 600` after `won`, only when the scene is showing and
motion is not reduced. With `?flat=1`, after a failure or under reduced motion there are no sprinkles to wait for, so
the modal opens at once. The delay uses one timer that is cleared on unmount. The game state, stats and saved game are
already final when `won` is set, so the delay is presentation only. `FailModal` is not delayed and the scene shows no
extra effect on a failed game. On the final life `FailModal` covers the wrong-cookie wobble, and `WinModal` covers most
of the sprinkle life. This is intended: the modal is the main signal.

### Rendering

`frameloop="demand"`. A scene-level hook calls `invalidate()` on a prop change and on every tick while a tween is
active, then stops. It also calls `invalidate()` once on canvas resize and once for the first frame. Dough tiles (with
`instanceColor` from `REGION_HEX`), crumbs, cookie chips and sprinkles are `InstancedMesh`. Region borders are thin
raised ridges from `regionEdges` in `src/game/core.ts`, drawn once per shared border. Cookies are a flattened lathe with
instanced chips, and a static face of two eyes and a mouth in geometry. There are no shadow maps, and a blob-shadow quad
sits under each cookie. Pixel ratio is capped at 2. There is no draw call or triangle budget, because it cannot be
measured by the checks in this phase: instancing keeps the counts low, and the p95 frame time in Goals is the check.

### Lazy boundary and failure paths

`GameScreen` reads `?flat=1` once with `isFlatForced`. When it is true, `GameScreen` does not render `SceneLayer` and
shows no message. Otherwise it builds `SceneLayer` and passes it to `Board` as the `canvas` prop. `SceneLayer` holds
`React.lazy(() => import('../scene/TrayScene.tsx'))` inside `Suspense fallback={null}` and an error boundary. Before the
import starts, `hasWebGL()` creates a throwaway `webgl2` or `webgl` context, releases it with `WEBGL_lose_context` at
once, caches the result, and the download is skipped if no context exists. Four events end on the flat board with the
message `SCENE_FALLBACK_TEXT` from `src/lib/text.ts`, shown as `role="status"`: the probe fails, the import rejects,
`webglcontextlost` fires, the scene throws. A later mount that skips the download because the session flag is set shows
the same message, because the failure persists.

The failure contract has three callbacks on `TrayScene`: `onFirstFrame()`, `onFailure(reason)` and `onRestored()`, with
`reason` either `'lost'` or `'error'`. `TrayScene` reports a lost context as `'lost'` and an error thrown in the frame
tick (a try/catch around the tick) as `'error'`. `SceneLayer` reports a failed probe, a rejected import and a render
error caught by the error boundary as `'error'`. `GameScreen` owns the state (`sceneFailed`) and sets it for both
reasons. It calls `markSceneBroken()` for `'error'` only, so the session flag stops later downloads and a lost context
does not. `onRestored` clears `sceneFailed`.

The `webglcontextlost` handler calls `preventDefault()`, which is what makes the browser fire `webglcontextrestored`.
After a loss the board shows `full` and `TrayScene` stays mounted with `hidden` true (`visibility: hidden` on its
wrapper), so its listener can still receive the restore, and the scene shows again after its next first frame. The
unmount cleanup removes the `webglcontextlost` listener before it calls `forceContextLoss()`, so the cleanup itself
cannot be read as a failure. `Board` renders in the `!paused` branch of `GameScreen`, so pausing or leaving the game
unmounts `SceneLayer` with it, and the cleanup calls `forceContextLoss()` so repeated games do not exhaust the browser
context limit.

Only `src/scene/TrayScene.tsx` and files under `src/scene/render/` import `three` or `@react-three/*`. ESLint
`no-restricted-imports` with glob patterns enforces this, with one combined block per file set. It also forbids
`src/scene/model/` from importing `react`, `zustand` or any `src/game/` file except `src/game/types.ts` (type-only),
and forbids every file under `src/scene/` from importing `src/store/`. Item 18 of the implementation plan lists the
blocks.

### Bundle gate

`scripts/check-bundle.ts` reads `dist/index.html`. The initial set is the files named by `<script type="module">` and
`<link rel="modulepreload">`, plus their static imports, and it ignores Vite's `__vite__mapDeps` preload list. It gzips
each file at level 9, counts 1 kB as 1000 bytes, fails if the initial set exceeds 450 kB, fails if an initial file
contains a `three` marker (the string `WebGLRenderer`), and prints the scene chunk size (the file matching
`TrayScene-*.js`) against the 250 kB estimate. Phase 1 confirms on a prototype build that the marker survives
minification and that the dynamic `import()` of `TrayScene.tsx` splits the scene chunk without `manualChunks` on Vite 8.
If the marker does not survive, the check falls back to failing when `TrayScene-*.js` is named in the entry's static
imports. The initial size is recorded as the baseline in the first commit message and in `docs/plan.md` before any scene
code lands. The engine worker asset is not counted as initial JS. `drei` is not imported unless a named helper is
needed.

### Test seams

jsdom has no WebGL, so `TrayScene` is not mounted in unit tests. `src/scene/model/` is covered by pure unit tests.
Component tests mock `src/scene/TrayScene.tsx` with a stub and cover: lazy mount, the `overlay` flip after
`onFirstFrame`, fallback on a rejected import, fallback when `getContext` returns null (which jsdom already does),
unmount on pause, and the existing board tests passing in `overlay` mode. Global setup will stub `matchMedia`
(including `change` events for the reduced-motion hook) and `ResizeObserver`. Real rendering is checked through
agent-browser and by hand.

## Alternatives Considered

### Alternative A: Raycasting in the scene, feeding `gestures.ts`

* **Pros**: Works with any camera, including a perspective one with full depth. An estimated 30 lines (one `Raycaster`
    against the tray plane). No overlay alignment, no `scaleY` squash, no layout-height function.
* **Cons**: The scene would own pointer input, so keyboard and screen-reader input would live in a second place and
    both would have to stay in step. It still needs the flat grid for focus and labels. It adds three.js code to the
    input path, which the failure fallback must then replace.
* **Reason for Rejection**: An output-only scene keeps input and accessibility in one place, and the flat grid already
    handles every gesture (tap, double tap, long press, drag, keyboard). The cost of this choice is that text assuming
    scene-side picking must be reworded in the same change. Item 21 of the implementation plan lists at least these
    edits: `docs/ui-plan.md` section 2.3 ("square canvas") and section 3 ("a pointer ray finds the cell",
    "`touch-action: none` on the canvas", the focus ring drawn in the scene), and `docs/plan.md` D4 (names `drei`),
    the section 5 risk about tapping in a tilted view, section 7 and section 8 ("picking"), and phase 4.

### Alternative B: Perspective camera with a CSS `matrix3d` overlay

* **Pros**: Real depth (far rows smaller). Browsers hit-test through `matrix3d`, so no raycasting is needed.
* **Cons**: The matrix must be computed from the four projected tray corners and kept in sync on every resize.
    Cell hit areas shrink toward the back rows, which is worse at 16x16. Safari hit-testing and focus-ring rendering
    through `matrix3d` are untested here.
* **Reason for Rejection**: The orthographic tilt gives the same alignment with a single constant and `scaleY`, and
    costs less code and less risk. It can be revisited if the orthographic look proves too flat in the phone check.

### Alternative C: CSS-only tilt of the existing board

* **Pros**: No three.js, no bundle cost, no WebGL failure paths. Input stays correct because the browser maps hits.
* **Cons**: It is not a three.js scene, so it does not meet assumption A4 in `docs/srs.md`. Cookies, crumbs and
    sprinkles would be CSS or SVG art with no 3D lighting.
* **Reason for Rejection**: The SRS requires a real three.js scene.

### Alternative D: Raw three.js without react-three-fiber

* **Pros**: Saves an estimated 30 to 40 kB gzip (not measured), because the reconciler is not shipped. The scene is
    fixed, with no events and no orbit, so little of r3f's API is used.
* **Cons**: Imperative code, so mounting, resizing, disposal and context loss are all written by hand. Less help from
    the ecosystem, and `@react-three/fiber` is already in `package.json`.
* **Reason for Rejection**: For this phase react-three-fiber is already in the stack, and the budget is not yet
    measured. Revisit if the scene chunk exceeds its 250 kB gzip estimate. Switching is then a rewrite of
    `src/scene/render/` and `TrayScene.tsx`, because the render code is written against r3f.

### Alternative E: A loading screen that holds play until the scene is ready

* **Pros**: The player never sees the flat board change into the 3D one.
* **Cons**: The game would wait on a download that can fail or be slow. The flat board already exists and is
    complete, so it is a better first paint than a loading screen. SRS N-5 asks for a loading screen, so this choice is
    a deviation (Decisions 2).
* **Reason for Rejection**: The scene is progressive enhancement. The game never waits on it.

### Alternative F: Animate from the store's `lastEvent`

* **Pros**: No scene-side comparison code, and no new state.
* **Cons**: `lastEvent` is set only when a cookie is placed and is cleared by every crumb, undo and hint action.
    It carries nothing for crumbs, undo or a win, and it cannot tell a restored board from a played one.
* **Reason for Rejection**: It does not carry enough information. Comparing the previous and next `cells` needs no
    store change.

## Risks and Mitigations

* **Hit height under 44 px.** Impact: harder taps on a phone at every tier. Mitigation: the 25 degree tilt (Decisions
  1), the recorded
  deferral, and `?flat=1` as the control in the phone checklist.
* **Phone frame rate not measured.** Impact: SRS N-4 is unmet. Mitigation: `frameloop="demand"`, instancing, the pixel
  ratio cap, the desktop p95 target and the owner's phone run of the checklist. Recorded as a deferral.
* **Safari and WebKit behaviour.** Impact: `scaleY` hit-testing or context loss on a backgrounded tab could misplace
  taps or blank the scene. Mitigation: the owner checks on iOS in the phone checklist, `?flat=1` is the rollback, and
  the restore path is part of the failure design.
* **Scene and overlay drift apart.** Impact: the picture and the taps disagree. Mitigation: both read `trayLayout`, unit
  tests cover sizes 5, 10 and 16, and the owner checks the alignment by eye at 5x5 and 16x16.
* **Layout shift at the flip.** Impact: controls move under a finger, and a drag in progress is cancelled. Mitigation:
  Decisions 3.
* **Browser context limit.** Impact: later games lose 3D. Mitigation: one canvas, and `forceContextLoss()` on unmount.
* **Silent blank canvas after the first frame.** Impact: a transparent board over nothing. Accepted residual risk: the
  board switches to `overlay` only after `onFirstFrame`, which covers a missing scene but not a driver fault that draws
  nothing after a first frame. A pixel read was considered and dropped, because with `frameloop="demand"` it may read
  zeros and send players to the flat board for no reason.
* **Bundle over 450 kB.** Impact: N-5 is broken. Mitigation: the bundle script fails the check and the lint rule
  keeps `three` out of the entry chunk.
* **Security.** No new risk. The scene makes no network call beyond the same-origin lazy chunk, handles no user data,
  adds no storage keys and loads no external textures or models.

## Detailed Implementation Plan

Paths are relative to the repository root. Every new module uses explicit `.ts` and `.tsx` import extensions. No file
under `src/store/`, `src/storage/` or `src/game/` changes.

### Build order

Each phase ends with `npm run build`, `npx vitest run` and `npm run lint` passing, so the tree is buildable and testable
at every checkpoint.

1. **Phase 1, baseline.** Item 19. Build the current app and record the initial gzip size. Add the JSON import
   attributes to `src/engine/seedbank.ts` and set `resolveJsonModule` in `tsconfig.node.json` (Decisions 4). Build a
   throwaway prototype
   with a lazy `import('three')` to confirm that `WebGLRenderer` survives minification in the scene chunk, and that the
   chunk splits without `manualChunks`.
2. **Phase 2, pure model.** Items 1 to 6 and 18 with their tests.
3. **Phase 3, overlay board.** Items 12, 13, 15 and 16, and the `Board` and `Cell` tests of item 17. `visuals` defaults
   to `full`, so the app behaves as before.
4. **Phase 4, scene.** Items 7 to 11 and 14, and the `SceneLayer`, `GameScreen` tests of item 17. First agent-browser
   run.
5. **Phase 5, tooling and docs.** Items 20 and 21, the stress run and the owner's phone checklist.

### Target Files to Create/Modify

#### 1. `src/scene/model/constants.ts` (Create)

* **Type / Scope**: TypeScript constants, pure.
* **Proposed Changes**: Exports `TILT_RAD` (25 degrees in radians), `CELL = 1`, `RIM = 0.6`, `TRAY_THICKNESS = 0.25`,
    `COOKIE_HEIGHT = 0.45`, `SQUISH_MS = 220`, `SETTLE_MS = 160`, `WOBBLE_MS = 350`, `WRONG_GHOST_MS = 600` (wobble,
    then crack for the rest), `CRUMB_STAGGER_MS = 30`, `SPRINKLE_COUNT = 120`, `SPRINKLE_LIFE_MS = 2500`,
    `SPRINKLE_GRAVITY`, `SPRINKLE_LAUNCH_SPEED`, `MAX_STAGGERED_CRUMBS = 24` and `SPRINKLE_INTRO_MS = 600`.
    `SQUASH = Math.cos(TILT_RAD)` is derived here so the overlay and the camera read one source. Easing is
    `easeOutBack` for squish and `easeOutCubic` for settle.

#### 2. `src/scene/model/trayLayout.ts` and `trayLayout.test.ts` (Create)

* **Type / Scope**: Pure function plus unit test.
* **Proposed Changes**: `trayLayout(size: number, rootW: number, overlay: boolean)` returns
    `{ cellPx, gridPxW, gridPxH, rimPx, canvasW, canvasH }`. `rootW` is the `Board` root width. In `full`,
    `cellPx = clamp(rootW / size, 32, 44)`, `rimPx = 0` and `gridPxH = gridPxW`. In `overlay`,
    `cellPx = clamp(rootW / (size + 2 * RIM), 32, 44)`, `rimPx = RIM * cellPx` and `gridPxH = gridPxW * SQUASH`.
    `gridPxW = cellPx * size` in both. `canvasW` and `canvasH` always use the overlay cell size `oc`:
    `canvasW = (size + 2 * RIM) * oc` and `canvasH = ((size + 2 * RIM) * SQUASH + 2 * max(TRAY_THICKNESS,
COOKIE_HEIGHT) * sin(TILT_RAD)) * oc`. With `rootW = 0` it returns the `full` layout with `cellPx = 32`. Tests: sizes
5, 10 and 16;
    `rootW = 0`; `full` equals the phase 3 sizes; `gridPxH` shrinks by exactly `SQUASH` in `overlay`; the canvas aspect
    equals the `cameraFit` aspect.

#### 3. `src/scene/model/cameraFit.ts` and `cameraFit.test.ts` (Create)

* **Type / Scope**: Pure function plus unit test.
* **Proposed Changes**: `cameraFit(size, canvasW, canvasH)` returns `{ zoom, position, target, near, far }` for an
    orthographic camera tilted `TILT_RAD` from straight down. `target` is the tray centre, `position` is `size * 2`
    from `target` along the tilt direction, `near = 0.1`, `far = size * 6`. Width in world units is `size + 2 * RIM`.
    Height is `(size + 2 * RIM) * SQUASH + 2 * max(TRAY_THICKNESS, COOKIE_HEIGHT) * sin(TILT_RAD)`.
    `zoom = min(canvasW / width, canvasH / height)`. Tests use a hand-written orthographic projection (no `three`):
    the four tray corners project inside the viewport for sizes 5, 10, 16 and aspect ratios 1:1, 4:3 and 9:19, and
    with the `trayLayout` canvas the zoom is width-bound.

#### 4. `src/scene/model/diffCells.ts` and `diffCells.test.ts` (Create)

* **Type / Scope**: Pure function plus unit test.
* **Proposed Changes**: `diffCells(prev: readonly CellState[] | null, next: readonly CellState[], prevKey: string |
    null, nextKey: string): readonly Transition[]` with `Transition = { cell: number; kind: 'cookieIn' | 'crumbIn' |
    'wrong' | 'instant'; order: number }`, where `order` is the stagger index (0 for the cookie or `wrong`).
    `CellState` is a type-only import from `src/game/types.ts`. Rules exactly as in the Proposed Architecture. With
    several cookie or `wrong` changes in one diff, the lowest cell index animates and the rest are `instant`. Tests: new
    puzzle, retry, resume, single cookie, cookie with 30 auto-crumbs, wrong cookie, crumb to cookie, crumb to locked,
    cookie to locked, two cookies in one diff, undo restoring a cookie, removal.

#### 5. `src/scene/model/timelines.ts` and `timelines.test.ts` (Create)

* **Type / Scope**: Pure easing and timeline functions plus unit test.
* **Proposed Changes**: Each takes elapsed milliseconds and `reduced`. `squish(t, reduced): { scale: number }`,
    `settle(t, reduced): { y: number }`, `wobbleCrack(t, reduced): { rotZ: number; cracked: boolean }` and
    `sprinkleState(i, t, seed, reduced): { position: [number, number, number]; scale: number }`. With `reduced` true
each
    returns its end state at `t = 0`: `wobbleCrack(0, true)` returns the locked-crumb end state with no ghost, and
    `sprinkleState` returns the end position. Tests: `squish` scale rises to 1 and stays there for `t >= SQUISH_MS`,
    `settle` y falls to 0, `wobbleCrack` ends with `cracked` true at `WRONG_GHOST_MS`, and the reduced shortcut.

#### 6. `src/scene/model/scatter.ts` and `scatter.test.ts` (Create)

* **Type / Scope**: Pure seeded layout plus unit test.
* **Proposed Changes**: `crumbOffsets(seed: number, cell: number): readonly [number, number][]` and
    `sprinklePaths(seed: number, count: number): readonly SprinklePath[]`, built on `createRng` from
    `src/engine/prng.ts`. `seed` is the number from `levelSeed(tier, level)`. No `Math.random`. Tests: the same seed
    gives identical output, different seeds differ, all offsets stay inside one cell.

#### 7. `src/scene/render/` components and `useSceneFrames.ts` (Create)

* **Type / Scope**: Files `Tray.tsx`, `Dough.tsx`, `Cookie.tsx`, `Crumbs.tsx`, `Sprinkles.tsx` and `useSceneFrames.ts`.
    react-three-fiber components, not unit tested in jsdom. They import `REGION_HEX` from
    `src/components/regionStyles.ts` and `regionEdges` from `src/game/core.ts`, which the lint rule allows in `render/`.
* **Proposed Changes**: `Tray` draws the rim and base. `Dough` is one `InstancedMesh` of tiles coloured by
    `REGION_HEX[regions[i]]`, plus raised ridges from `regionEdges`, drawn once per shared border. `Cookie` is a shared
    flattened lathe geometry with instanced chips and a static face, with a blob-shadow quad under each (a radial
    gradient `CanvasTexture`). `Crumbs` is an `InstancedMesh` for crumbs and locked crumbs, the latter darker.
    `Sprinkles` is an `InstancedMesh` of `SPRINKLE_COUNT` pieces driven by `sprinkleState`. `useSceneFrames` keeps an
    active-tween count (a tween registers on start and unregisters when its elapsed time passes its duration), calls
    `invalidate()` per tick while the count is above zero, and once on resize and first frame. Geometries and materials
    are module-level and shared. The cookie lathe profile, chip count, face geometry, ridge size, light rig and colours
    are implementer discretion. Colours come from `REGION_HEX` and the `@theme` tokens in `src/index.css`. This look is
    excluded from the claim that the plan needs no impactful decisions.

#### 8. `src/scene/TrayScene.tsx` (Create)

* **Type / Scope**: Default-exported lazy entry, wrapped in `React.memo`. The only file outside `render/` that imports
    `three` or `@react-three/*`.
* **Proposed Changes**: Props `{ cells, regions, size, status, reducedMotion, sceneKey, seed, hidden, onFirstFrame,
    onFailure, onRestored }`. Renders a wrapper `div` with `pointer-events: none`, `aria-hidden`, `tabIndex={-1}` and
    `visibility: hidden` when `hidden` is true, around `<Canvas frameloop="demand" dpr={[1, 2]} orthographic
    gl={{ alpha: true }}>`. The `cameraFit` result goes in through the `camera` prop (`zoom`, `position`, `near`,
    `far`) and `lookAt(target)` in `onCreated`. A fixed light rig. Keeps the previous cells and key in a ref and feeds
    `diffCells`. Starts sprinkles on a seen `playing` to `won` change and clears them when `sceneKey` changes. The
    `webglcontextlost` handler calls `preventDefault()` and then `onFailure('lost')`. A `webglcontextrestored` handler
    calls `onRestored()`. A try/catch around the frame tick calls `onFailure('error')`. The unmount cleanup removes the
    `webglcontextlost` listener, then calls `forceContextLoss()`.

#### 9. `src/components/SceneLayer.tsx`, `SceneErrorBoundary.tsx` (Create)

* **Type / Scope**: React components without a static `three` import. `SceneLayer` is wrapped in `React.memo`.
* **Proposed Changes**: `SceneLayer` holds `lazy(() => import('../scene/TrayScene.tsx'))`, `Suspense fallback={null}`
    and the error boundary. Props are the `TrayScene` props. It skips the download and calls `onFailure('error')` when
    `hasWebGL()` returns false, or when `isSceneBroken()` is true. It calls `onFailure('error')` for a rejected import
    and for a render error caught by the boundary. It forwards `onFirstFrame`, `onRestored` and `onFailure('lost')`.
    `?flat=1` is handled by `GameScreen`, so `SceneLayer` does not read it.

#### 10. `src/lib/webgl.ts` and `src/lib/webgl.test.ts` (Create)

* **Type / Scope**: DOM helper plus unit test.
* **Proposed Changes**: `hasWebGL(): boolean` creates a throwaway `webgl2` or `webgl` context, releases it with
    `WEBGL_lose_context` at once, and caches the result in module memory. `isFlatForced(search: string): boolean`
    reads `flat=1`. `markSceneBroken()` and `isSceneBroken()` keep a session flag in module memory. Tests:
    `getContext` returning null gives `false`; a context object gives `true` and is released once; the result is
    cached; `?flat=1` parsing; the session flag. Tests spy on `console.error` to silence the jsdom "not implemented"
    `getContext` log.

#### 11. `src/hooks/useReducedMotion.ts` and `useReducedMotion.test.tsx` (Create)

* **Type / Scope**: React hook plus test.
* **Proposed Changes**: Reads `matchMedia('(prefers-reduced-motion: reduce)')` and listens for `change`. The persisted
    reduce-motion setting of FR-36 is deferred (see Non-Goals). Tests use `setMatchMedia(matches)` from item 16 and
    fire a `change` event.

#### 12. `src/components/Cell.tsx` (Modify)

* **Type / Scope**: Presentational component.
* **Proposed Changes**: New prop `visuals: 'full' | 'overlay'`, default `'full'`. In `overlay` drop the region fill
    and the crumb, cookie and locked spans, keep borders, `data-*`, `aria-label`, focus outline, hint and conflict
    rings, and replace `brightness-90` with a translucent cocoa wash (`bg-cocoa/15`, class name confirmed against the
    `@theme` tokens and the canonical-class lint rule). `full` output is unchanged. If a ring fails the 3:1 contrast
    check, the fix is made for `overlay` only.

#### 13. `src/components/Board.tsx` (Modify)

* **Type / Scope**: Board component.
* **Proposed Changes**: New props `visuals` and `canvas?: ReactNode`. `Board` derives the squash from `visuals`. Today
    `Board` is a `w-full overflow-auto` root around a centred grid. It gains a `relative` content div inside the root.
    The content div holds the `canvas` slot as a sibling of the grid (never inside `role="grid"`). In `overlay` it adds
    `rimPx` padding left and right and `rimPx * SQUASH` above, the grid gets `transform: scaleY(squash)` with
    `transform-origin: top`, and the content div height comes from `trayLayout`. In `full` nothing changes. A
    `ResizeObserver` on the root feeds `rootW` to `trayLayout`; with `rootW = 0` the `canvas` slot is skipped. The grid
    keeps `mx-auto`, `max-w-(--tray-max)` and `min-w-(--tray-min)`. The three CSS variables stay the only inline custom
    properties. When `visuals` changes during an active drag, `Board` cancels the drag through its existing cancel path.
    Gesture, keyboard and ARIA code is otherwise untouched.

#### 14. `src/components/screens/GameScreen.tsx` (Modify)

* **Type / Scope**: Screen component.
* **Proposed Changes**: The existing whole-`game` subscription stays. Add three selectors for the scene props
    (`game.cells`, `game.puzzle`, `game.status`) and compute `seed = levelSeed(game.tier, game.level)` and
    `sceneKey`. New hooks go above the `if (game === null) return null` line. State: `sceneReady`, `sceneFailed`.
    `overlay` is derived: `sceneReady && !paused && !sceneFailed`. `sceneReady` is set by `onFirstFrame` and cleared
    by `onFailure`, and by the "adjust state while rendering" pattern when `paused` changes (no effect, so the
    `set-state-in-effect` lint rule passes). `onFirstFrame`, `onFailure` and `onRestored` are `useCallback`. It reads
    `?flat=1` once with `isFlatForced`; when true it does not render `SceneLayer` and shows no message. Otherwise it
    builds `SceneLayer` and passes it to `Board` as `canvas`. `onFailure('error')` calls `markSceneBroken()`,
    `onFailure('lost')` does not, and both set `sceneFailed`. `onRestored` clears `sceneFailed`. The message
    `SCENE_FALLBACK_TEXT` shows with `role="status"` while `sceneFailed` is true or `isSceneBroken()` is true at mount.
    `hidden` is `sceneFailed`. `WinModal` is delayed by `SPRINKLE_INTRO_MS` only when `sceneReady &&
!useReducedMotion()`,
    with one timer cleared on unmount.

#### 15. `src/lib/text.ts` (Modify)

* **Type / Scope**: Strings.
* **Proposed Changes**: Add `SCENE_FALLBACK_TEXT = '3D view is unavailable. Showing the flat board.'`.

#### 16. `src/test/setup.ts` (Modify)

* **Type / Scope**: Vitest setup.
* **Proposed Changes**: Stub `window.matchMedia` with `addEventListener('change')` support, exported helper
    `setMatchMedia(matches: boolean)`. Stub `ResizeObserver` as a class that never fires on its own, with exported
    `setResizeWidth(px: number)` that fires all observers. Tests read the helpers from `src/test/setup.ts`.

#### 17. Component tests (Modify and Create)

* **Type / Scope**: Component tests. `src/components/Board.test.tsx` and `src/components/Board.pointer.test.tsx`
    (Modify), `src/components/screens/screens.test.tsx` (Modify), `src/components/SceneLayer.test.tsx` (Create).
    They mock `TrayScene` with a stub that exports `triggerFirstFrame`, `triggerFailure(reason)` and
    `triggerRestored`. The path is `../scene/TrayScene.tsx` in `src/components/` and `../../scene/TrayScene.tsx` in
    `src/components/screens/`.
* **Proposed Changes**: Existing board input tests also run with `visuals="overlay"`, except the crumb-span assertion at
    `Board.pointer.test.tsx:159`, which runs in `full` only. New tests: overlay drops fills and marks but keeps labels
    and rings; lazy mount and the flip after `triggerFirstFrame`; fallback on a rejected import; fallback when
    `getContext` returns null; a lost context then `triggerRestored` clears the message; the session flag blocks the
    import; the message has `role="status"`; unmount on pause and a `full` board after resume until the next first
    frame; `?flat=1` never imports the scene and shows no message; the scene stub does not re-render on a tick;
    `WinModal` appears after `SPRINKLE_INTRO_MS` (fake timers) and at once under reduced motion; `Board` cancels a drag
    when `visuals` changes; `Board` with `rootW = 0` skips the canvas slot.

#### 18. `eslint.config.js` (Modify)

* **Type / Scope**: Lint config.
* **Proposed Changes**: `no-restricted-imports` with `patterns` (globs, because imports are relative), one combined
    block per file set, because flat-config blocks that match the same files replace each other. Outside
    `src/scene/TrayScene.tsx` and `src/scene/render/**`: ban `three` and `@react-three/*`. Under `src/scene/**`: ban
    `**/store/**`. Under `src/scene/model/**`: repeat the two bans above and add `react`, `zustand` and `**/game/**`
    except `**/game/types.ts`, with `allowTypeImports`.

#### 19. `scripts/check-bundle.ts` (Create) and `package.json` (Modify)

* **Type / Scope**: Node script, run as `node scripts/check-bundle.ts` on Node 24 (type stripping, explicit `.ts`
    imports), and an npm script. `scripts/` is already in `tsconfig.node.json`.
* **Proposed Changes**: Adds `"check:bundle": "node scripts/check-bundle.ts"`. The script reads `dist/index.html`. The
    initial set is the files named by `<script type="module">` and `<link rel="modulepreload">`, plus their static
    `import` specifiers, ignoring `__vite__mapDeps`. It matches files by basename, so `VITE_BASE` does not matter. It
    gzips each file at level 9 with `node:zlib` and sums bytes, where 1 kB is 1000 bytes. It fails when the sum exceeds
    450000 or any initial file contains `WebGLRenderer`, and prints the initial size and the size of the scene chunk
    (the file matching `TrayScene-*.js`) against the 250 kB estimate. The engine worker asset is not counted as initial
    JS. Exit code 1 on failure.

#### 20. `scripts/print-solution.ts` (Create) and `package.json` (Modify)

* **Type / Scope**: Node script for the browser check. It needs the import attributes of Decisions 4.
* **Proposed Changes**: Adds `"solution": "node scripts/print-solution.ts"`. Takes `tier` and `level`, gets the banked
    puzzle, and prints `[{ "row": n, "col": n }]`, 1-based, one entry per solution cell. An unknown tier exits 2 with a
    message. It also holds, as a comment, the agent-browser eval snippet that records `requestAnimationFrame` deltas
    and returns p95. A fresh browser profile starts Easy at level 0 (to be confirmed against `stats.ts` `nextLevel`),
    so no store change is needed.

#### 21. Documentation (Modify)

* **Type / Scope**: Documentation, one entry per file.
* **Proposed Changes**:
  * `CLAUDE.md`: status line, the "Deferred to later phases" entry for the 3D scene, the directory map
    (`src/scene/`, `src/components/SceneLayer.tsx`, `src/lib/webgl.ts`, `src/hooks/useReducedMotion.ts`), and a
    `src/scene/` section: `model/` is pure TypeScript with no store, no `react`, `three` or `zustand`, and only types
    from `src/game/types.ts` and `src/engine/prng.ts`; only `TrayScene.tsx` and `render/**` import `three` or
    `@react-three/*`; nothing under `src/scene/` imports `src/store/`.
  * `docs/plan.md`: phase 4 and section 7 drop "pointer picking" and add the output-only scene; D4 drops `drei`; the
    section 5 risks about tapping in a tilted view and about `touch-action: none` on the canvas (line 75) and the
    section 8 picking test are reworded; the baseline bundle size is recorded; the deferrals of Decisions 2 are added.
  * `docs/ui-plan.md`: section 2.3 ("square canvas"), section 3 "Picking" and `touch-action` (input stays on the
    flat grid), and the focus-ring line (the grid draws the ring).
  * `docs/srs.md`: N-5 is amended as in Decisions 2.

### Verification Plan

* **Compilation/Build**: `npm run build`, then `npm run check:bundle`. The baseline gzip number is recorded in the
    first commit message and in `docs/plan.md` before any scene code lands.
* **Unit Tests**: `npx vitest run`. Pure tests for items 2 to 6. DOM and component tests for items 10 to 17.
* **Static Analysis & Linting**: `npm run lint`, `npx prettier --check .`, and `npx markdownlint-cli2` (an external
  tool,
    not in `devDependencies`) on touched docs.
* **Test Coverage Requirement**: Every function in `src/scene/model/` has at least one test for each rule in the
    Proposed Architecture. Render files are not covered in jsdom.
* **E2E/Integration**: agent-browser (an external CLI) on `vite preview`. `npm run solution -- easy 0` gives the moves.
    The run first places one deliberate wrong cookie (the first non-solution cell in reading order), then places every
    solution cookie, reaches the win modal, and logs no console errors. Cells are found by the `aria-label` selectors
    that `Board.pointer.test.tsx` uses. The same run with WebGL disabled by an init script that overrides
    `HTMLCanvasElement.prototype.getContext` (to be confirmed in Phase 4) ends on the flat board with the message. The
    stress run defined in Goals records p95 frame time with the eval snippet from item 20 (software GL is smoke only).
    The owner phone checklist at 360 px uses `?flat=1` as control, includes backgrounding the tab, and includes a manual
    visual check of the tray alignment at 5x5 and 16x16.

--------------------------------------------------------------------------------

<!-- Drafted with EGM -->