# Tray Zoom and Pan Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or
> superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add layout-driven overlay zoom (`1` to `2` in `1.25x` steps) and a single-pointer Move pan mode with a view
toolbar in `GameScreen` and `Board` so every tray reaches `>= 44 px` hit height and full touch reachability.

**Architecture:** `src/scene/model/trayView.ts` holds pure zoom math (`stepZoom`, `scrollAfterZoom`) and `TrayView`,
while `trayLayout` scales overlay cell/canvas/rim geometry by `zoom`. `TrayViewControls` renders the toolbar outside the
`Board` scroll root (`overlay` view with `view` prop only), `Board` handles scroll-centre preservation and Move mode
touch guards, and `GameScreen` holds `view` state across pauses and resets it per puzzle.

**Tech Stack:** React 19, strict TypeScript (no `any`), Vite, Tailwind CSS v4, Vitest 5 with jsdom, ESLint
(`better-tailwindcss`), Prettier.

**Spec:** `docs/designs/phase-5d-zoom-and-pan.md` (Status: Approved). Section names below refer to it.

## Global Constraints

- Node 24, npm. Relative imports use explicit `.ts` and `.tsx` extensions.
- Strict TypeScript, no `any`, avoid `as` casts. Tailwind v4 utilities only; tokens live in `src/index.css`.
- Prettier defaults. Markdown lines at most 120 characters and strict markdownlint.
- `src/scene/model/**` stays pure TS (no `react`, `three`, `zustand`, `src/store/`, or DOM). `src/engine/**` and
  `src/tutorial/**` are untouched.
- Commit messages follow `type(scope): summary`; body lines at most 100 characters. Never add a `Co-Authored-By` or
  Claude/Anthropic attribution trailer. Stage specific files, never `git add -A`. Never use `--no-verify`.
- No worktree and no feature branch. Work and commit directly on `main` (not protected in this project, see
  `CLAUDE.md`) only when executing the plan.
- Gates before each commit: `npm run lint`, `./node_modules/.bin/tsc -b`,
  `./node_modules/.bin/prettier --check <touched files>`, and `npx vitest run`.
- Exact values: `ZOOM_MAX = 2` (`1.5625` if Stage 1 measurement fails); `ZOOM_STEP = 1.25`; root cap `max-h-[70svh]
  overscroll-contain` when `isOverlay && zoom > 1`; buttons `min-h-11 min-w-11`; focus ring
  `focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus`; initial JS growth < `2 kB` over
  post-5c `100.98 kB` (`100.82 kB` pre-5c; `limit: 450 kB`).

## Review Focus

1. `Board` must not render `TrayViewControls`, apply zoom layout, cap root height, or enable Move mode in `full` view
   (fallback / `?flat=1`) or `TutorialScreen` (`view` omitted), even if `GameScreen` already holds `view.zoom > 1` when
   WebGL context is lost. Tasks 3 and 4 test this.
2. When clicking `Zoom in` reaches `ZOOM_MAX` (or `Zoom out` reaches `1`) and disables the pressed button, focus must
   move to the other zoom button instead of dropping to `document.body`. Task 2 tests this.
3. Calling `scrollAfterZoom` when content did not overflow before (`before.w === viewport.w`) must centre the tray, and
   must clamp to `[0, max(0, after - viewport)]` at every edge without negative or `NaN` scroll offsets. Task 1 tests
   this.
4. Toggling Move mode on or off mid-drag must call `cancelGesture()`, clear `dragCells` preview, and prevent any cell
   action on pointer release, while allowing `'mouse'` pointers to paint and blocking `'touch'`/`'pen'`/`''` pointers
   when Move is on. Task 5 tests this.
5. `GameScreen` must keep `view` across Pause/Resume and Settings open/close (which unmount `Board`), and reset `view`
   to `{ zoom: 1, moveMode: false }` when `game` switches to another puzzle. Task 4 tests this.

---

### Task 1: Stage 1 layout, pure view maths, and frame-time measurement

**Files:**

- Modify: `src/scene/model/trayLayout.ts:22-57`
- Modify: `src/scene/model/trayLayout.test.ts:1-72`
- Create: `src/scene/model/trayView.ts`
- Create: `src/scene/model/trayView.test.ts`
- Modify (status note after measurement): `docs/designs/phase-5d-zoom-and-pan.md:4`

**Interfaces:**

- Produces (`src/scene/model/trayLayout.ts`): `trayLayout(size: number, rootW: number, overlay: boolean, zoom = 1):
  TrayLayout`.
- Produces (`src/scene/model/trayView.ts`): `ZOOM_MAX = 2`, `ZOOM_STEP = 1.25`, `export interface TrayView { readonly
  zoom: number; readonly moveMode: boolean }`, `export const DEFAULT_TRAY_VIEW: TrayView = { zoom: 1, moveMode: false }`,
  `stepZoom(zoom: number, dir: 1 | -1): number`, `scrollAfterZoom(scroll: { left: number; top: number }, viewport:
  { w: number; h: number }, before: { w: number; h: number }, after: { w: number; h: number }): { left: number;
  top: number }`.

> **Spec note to verify with owner before execution:** Decision 4 specifies `round2(zoom / 1.25)` on zoom out (`2 -> 1.6
> -> 1.28 -> 1.02 -> 1`), whereas Target Files #2 mentions `1, 1.25, 1.56, 1.95, 2` going up and back down. This task
> implements Decision 4 (`round2(zoom * 1.25)` / `round2(zoom / 1.25)`) unless the owner switches to a fixed ladder.

- [ ] **Step 1: Write failing tests in `src/scene/model/trayLayout.test.ts` and `src/scene/model/trayView.test.ts`**

In `src/scene/model/trayLayout.test.ts`:

- Test `trayLayout(size, 328, true, 1)` matches `trayLayout(size, 328, true)` for sizes `6`, `9`, `16`.
- Test overlay zoom (`1.25`, `1.56`, `2`): `cellPx` equals `oc * zoom`, `gridPxW`, `gridPxH`, `rimPx`, `canvasW`, and
  `canvasH` scale proportionally by `zoom`, and hit height `cellPx * SQUASH >= 44` at `zoom = 1.56` on sizes `6`..`16`.
- Test non-overlay (`overlay = false`) and `rootW = 0` ignore `zoom = 2` (same output as `zoom = 1`).

In `src/scene/model/trayView.test.ts`:

- Test `stepZoom` going up from `1` produces `1.25`, `1.56`, `1.95`, `2`, and clamps at `ZOOM_MAX`; going down from
  `1.95` steps `1.56`, `1.25`, `1` (and from `2` steps `1.6`, `1.28`, `1.02`, `1`), clamping at `1`.
- Test `scrollAfterZoom`: keeps visible centre when extent doubles (`scroll: { left: 100, top: 50 }`,
  `viewport: { w: 328, h: 400 }`, `before: { w: 400, h: 400 }`, `after: { w: 800, h: 800 }` ->
  `{ left: 364, top: 300 }`); centres a tray that did not overflow before (`before.w === viewport.w`, `scroll.left === 0`
  -> `(after.w - viewport.w) / 2`); clamps to `[0, max(0, after - viewport)]` at edges and when `after <= viewport`.

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/scene/model/trayLayout.test.ts src/scene/model/trayView.test.ts`
Expected: FAIL (`trayView.ts` missing, `trayLayout` ignores 4th arg).

- [ ] **Step 3: Implement `zoom` parameter in `src/scene/model/trayLayout.ts` and create `src/scene/model/trayView.ts`**

In `src/scene/model/trayLayout.ts`:

- Add `zoom = 1` as 4th parameter to `trayLayout`.
- Keep `if (rootW <= 0 || !overlay)` returning the existing unscaled `TrayLayout` (computed with `oc`, ignoring
  `zoom`).
- In the overlay branch (`rootW > 0 && overlay`), set `cellPx = oc * zoom`, `gridPxW = cellPx * size`,
  `gridPxH = gridPxW * SQUASH`, `rimPx = RIM * cellPx`, `canvasW = (size + 2 * RIM) * cellPx`, and
  `canvasH = ((size + 2 * RIM) * SQUASH + 2 * Math.max(TRAY_THICKNESS, COOKIE_HEIGHT) * Math.sin(TILT_RAD)) * cellPx`.

In `src/scene/model/trayView.ts`:

- Export `ZOOM_MAX = 2`, `ZOOM_STEP = 1.25`, `TrayView`, `DEFAULT_TRAY_VIEW`, `stepZoom`, and `scrollAfterZoom`
  (pure TS only, no DOM/React/three imports; `Math.round(val * 100) / 100` clamped to `[1, ZOOM_MAX]`; `scrollAfterZoom`
  returns `{ left: 0, top: 0 }` or clamped centre-preserving coordinates guarding `before <= 0`).

- [ ] **Step 4: Run unit tests to verify they pass**

Run: `npx vitest run src/scene/model/trayLayout.test.ts src/scene/model/trayView.test.ts`
Expected: PASS.

- [ ] **Step 5: Stage 1 measurement — canvas size p95 and alignment check (Pass Rule)**

Temporarily force `zoom = 2` on a `16x16` tray in a local `vite preview` build (revert any temporary test hook before
commit) and run the `requestAnimationFrame` p95 measurement from `scripts/print-solution.ts` (desktop, hardware GL via
`agent-browser` or headless Chrome) at `16x16` zoom `2` (`~1101 x 1022` CSS px canvas), plus inspect alignment of grid
lines vs 3D dough ridges at sizes `9`, `12`, and `16` at zoom `1.25`, `1.56`, and `2`.

**Pass rule:**

1. Desktop p95 frame time at `16x16` zoom `2` is under `18 ms`.
2. Grid cell borders and 3D dough ridges stay aligned at sizes `9`, `12`, and `16` across zoom `1.25`, `1.56`, and `2`.

If `16x16` at zoom `2` fails `< 18 ms`, change `ZOOM_MAX` to `1.5625` in `trayView.ts`, update `trayView.test.ts`, and
re-measure. If `1.5625` also fails `< 18 ms`, stop and report to the owner before continuing. Record the measured p95
result as one line in `docs/designs/phase-5d-zoom-and-pan.md` Status.

- [ ] **Step 6: Run gates and commit Stage 1**

Run:

```bash
npm run lint
./node_modules/.bin/tsc -b
./node_modules/.bin/prettier --check src/scene/model/trayLayout.ts src/scene/model/trayLayout.test.ts \
  src/scene/model/trayView.ts src/scene/model/trayView.test.ts
npx vitest run
```

Expected: all pass. Commit:

```bash
git add src/scene/model/trayLayout.ts src/scene/model/trayLayout.test.ts \
  src/scene/model/trayView.ts src/scene/model/trayView.test.ts docs/designs/phase-5d-zoom-and-pan.md
git commit -m "feat(scene): add zoom layout scaling and trayView math"
```

### Task 2: Toolbar text strings and `TrayViewControls` component

**Files:**

- Modify: `src/lib/text.ts:24-30`
- Create: `src/components/TrayViewControls.tsx`
- Create: `src/components/TrayViewControls.test.tsx`

**Interfaces:**

- Produces (`src/lib/text.ts`): `TRAY_VIEW_LABEL = 'Tray view'`, `ZOOM_OUT_LABEL = 'Zoom out'`,
  `ZOOM_IN_LABEL = 'Zoom in'`, `ZOOM_FIT_LABEL = 'Fit'`, `MOVE_MODE_LABEL = 'Move'`.
- Produces (`src/components/TrayViewControls.tsx`):

```ts
export interface TrayViewControlsProps {
  readonly zoom: number;
  readonly maxZoom: number;
  readonly moveMode: boolean;
  readonly onZoomIn: () => void;
  readonly onZoomOut: () => void;
  readonly onFit: () => void;
  readonly onToggleMove: () => void;
}
export function TrayViewControls(props: TrayViewControlsProps): JSX.Element;
```

- [ ] **Step 1: Write failing tests in `src/components/TrayViewControls.test.tsx`**

Test:

- Renders `role="group"` with accessible name `'Tray view'`, four buttons (`Zoom out`, `Zoom in`, `Fit`, `Move`) each
  with `min-h-11` and `min-w-11`, and an `<output>` displaying `'100%'` at `zoom = 1` / `'125%'` at `zoom = 1.25`.
- `Zoom out` is disabled at `zoom = 1`; `Zoom in` is disabled at `zoom = maxZoom`.
- `Move` button exposes `aria-pressed="false"` when `moveMode = false` and `aria-pressed="true"` when `moveMode = true`.
- Clicking each enabled button invokes its corresponding callback (`onZoomIn`, `onZoomOut`, `onFit`, `onToggleMove`).
- Clicking `Zoom in` when the next step reaches `maxZoom` (rerendered with `zoom = maxZoom`) moves focus to `Zoom out`;
  clicking `Zoom out` when the next step reaches `1` (rerendered with `zoom = 1`) moves focus to `Zoom in`.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/components/TrayViewControls.test.tsx`
Expected: FAIL (`TrayViewControls.tsx` does not exist).

- [ ] **Step 3: Add labels to `src/lib/text.ts` and implement `src/components/TrayViewControls.tsx`**

Add the five label constants in `src/lib/text.ts`.
Implement `TrayViewControls` in `src/components/TrayViewControls.tsx`:

- Container `<div role="group" aria-label={TRAY_VIEW_LABEL} className="flex flex-wrap items-center justify-between
  gap-2">` with the four `type="button"` controls (`min-h-11 min-w-11`, `focus-visible:outline-2
  focus-visible:outline-offset-2 focus-visible:outline-focus`) and `<output aria-live="polite" className="text-xs
  font-semibold tabular-nums text-cocoa">{`${Math.round(zoom * 100)}%`}</output>`.
- Keep `zoomInRef`, `zoomOutRef`, and `pendingFocusRef` (`'in' | 'out' | null`). When `Zoom in` is clicked and `zoom`
  updates to `>= maxZoom`, a `useLayoutEffect` moves focus to `zoomOutRef.current`; when `Zoom out` is clicked and `zoom`
  updates to `<= 1`, it moves focus to `zoomInRef.current`.

- [ ] **Step 4: Run gates and commit**

Run:

```bash
npm run lint
./node_modules/.bin/tsc -b
./node_modules/.bin/prettier --check src/lib/text.ts src/components/TrayViewControls.tsx src/components/TrayViewControls.test.tsx
npx vitest run
```

Expected: all pass. Commit:

```bash
git add src/lib/text.ts src/components/TrayViewControls.tsx src/components/TrayViewControls.test.tsx
git commit -m "feat(board): add TrayViewControls toolbar component"
```

### Task 3: Integrate zoom layout, toolbar, and `scrollAfterZoom` in `Board`

**Files:**

- Modify: `src/components/Board.tsx:18-45,53-81,240-265,308-370`
- Modify: `src/components/Board.test.tsx:25-57,269-350,384-410`

**Interfaces:**

- Consumes: `TrayView`, `ZOOM_MAX`, `stepZoom`, `scrollAfterZoom` from `src/scene/model/trayView.ts`; `trayLayout` from
  `src/scene/model/trayLayout.ts`; `TrayViewControls` from `src/components/TrayViewControls.tsx`.
- Produces: `BoardProps.view?: TrayView` and `BoardProps.onViewChange?: (view: TrayView) => void` in
  `src/components/Board.tsx`.

- [ ] **Step 1: Write failing tests in `src/components/Board.test.tsx`**

Extend `renderBoard` `overrides` with `view: TrayView` and `onViewChange: (view: TrayView) => void`.
Add tests inside `describe('Board')` (with `setResizeWidth(328)`):

- No `Tray view` group renders when `view`/`onViewChange` are omitted, or when `view` is passed with `visuals="full"`.
- With `visuals="overlay"`, `view={{ zoom: 1, moveMode: false }}`, and `onViewChange`, `Tray view` toolbar renders
  outside `rootRef` (`rootRef` contains `grid`, not the `Tray view` group), and `grid.parentElement` remains the
  `content` div.
- At `zoom: 1.25` in `overlay` view (`size = 8`), `grid` sets `--tray-min` and `--tray-max` to `${layout.gridPxW}px`,
  `contentDiv` `minWidth` equals `${layout.canvasW}px`, and `root` has `max-h-[70svh]` and `overscroll-contain` (whereas
  at `zoom: 1` or `visuals="full"`, `root` lacks `max-h-[70svh]`).
- Clicking `Zoom in` calls `onViewChange({ zoom: 1.25, moveMode: false })`; clicking `Fit` calls `onViewChange({ zoom: 1,
  moveMode: false })` and resets `root.scrollLeft = 0`, `root.scrollTop = 0`.
- When `root` metrics (`scrollLeft`, `scrollTop`, `clientWidth`, `clientHeight`, `scrollWidth`, `scrollHeight`) are
  stubbed before clicking `Zoom in` and `view` rerenders with `zoom: 1.25`, `root.scrollLeft` and `root.scrollTop`
  update to `scrollAfterZoom(...)` values.
- Existing tests at lines 269 and 320 (without `view`) keep passing unchanged.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/components/Board.test.tsx`
Expected: FAIL (`Tray view` toolbar not rendered, `--tray-min` unscaled).

- [ ] **Step 3: Update `src/components/Board.tsx` for toolbar, zoom layout, root cap, and scroll preservation**

In `src/components/Board.tsx`:

- Add optional `readonly view?: TrayView;` and `readonly onViewChange?: (view: TrayView) => void;` to `BoardProps`.
- Compute `zoom = isOverlay && view !== undefined ? view.zoom : 1` and pass it as 4th arg to `trayLayout(size, rootW,
  isOverlay, zoom)`.
- When `isOverlay && view !== undefined && view.zoom > 1`, set `'--tray-min'` and `'--tray-max'` on `gridStyle` to
  `` `${layout.gridPxW}px` ``; otherwise keep `` `${size * 32}px` `` and `` `${size * 44}px` ``.
- Wrap the returned JSX in `<div className="flex w-full flex-col gap-2">`, rendering `<TrayViewControls>` above
  `<div ref={rootRef} ...>` only when `isOverlay && view !== undefined && onViewChange !== undefined`.
- Add `max-h-[70svh] overscroll-contain` to the `rootRef` div when `isOverlay && zoom > 1`.
- Store `pendingScrollRef` (`{ type: 'fit' } | { type: 'zoom'; left: number; top: number; vw: number; vh: number;
  bw: number; bh: number } | null`) in zoom/fit click handlers before calling `onViewChange`, and apply `scrollAfterZoom`
  (or `0, 0` for `'fit'`) in `useLayoutEffect` keyed on `zoom`.

- [ ] **Step 4: Run gates and commit**

Run:

```bash
npm run lint
./node_modules/.bin/tsc -b
./node_modules/.bin/prettier --check src/components/Board.tsx src/components/Board.test.tsx
npx vitest run
```

Expected: all pass. Commit:

```bash
git add src/components/Board.tsx src/components/Board.test.tsx
git commit -m "feat(board): integrate zoom layout, TrayViewControls, and scrollAfterZoom"
```

### Task 4: Hold `view` state in `GameScreen` across pause and reset per puzzle

**Files:**

- Modify: `src/components/screens/GameScreen.tsx:44-66,194-228`
- Modify: `src/components/screens/screens.test.tsx:850-985`

**Interfaces:**

- Consumes: `DEFAULT_TRAY_VIEW`, `type TrayView` from `src/scene/model/trayView.ts`; `BoardProps.view` and
  `BoardProps.onViewChange` from Task 3.

- [ ] **Step 1: Write failing tests in `src/components/screens/screens.test.tsx`**

In `describe('GameScreen')` (using `setResizeWidth(328)` and `triggerFirstFrame()` from `traySceneStub.tsx`):

- Toolbar (`role="group", name="Tray view"`) is hidden in initial `full` mode before `triggerFirstFrame()`, appears after
  `triggerFirstFrame()`, and stays absent when `?flat=1` is set.
- Clicking `Zoom in` updates `<output>` to `'125%'`; pausing (`Pause` button or opening `Settings`, which unmounts
  `Board`) and resuming + `triggerFirstFrame()` preserves `'125%'`.
- Changing `useGameStore` to a different puzzle (`tier`/`level` changed, e.g. `level: game.level + 1`) resets `view`
  back to `'100%'` and `Move` `aria-pressed="false"`.
- In `describe('TutorialScreen')`, assert `screen.queryByRole('group', { name: /tray view/i })` is null.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/components/screens/screens.test.tsx`
Expected: FAIL (`Tray view` group not found in `GameScreen` overlay view).

- [ ] **Step 3: Add `view` state and `prevPuzzleKey` reset to `src/components/screens/GameScreen.tsx`**

In `src/components/screens/GameScreen.tsx` (above `if (game === null) return null;` at line 120):

- Compute `` const puzzleKey = game === null ? '' : `${game.tier}:${game.level}`; ``.
- Add `const [view, setView] = useState<TrayView>(DEFAULT_TRAY_VIEW);` and `const [prevPuzzleKey, setPrevPuzzleKey] =
  useState(puzzleKey);`.
- Adjust state during render (matching `prevPaused` at lines 55–59): if `prevPuzzleKey !== puzzleKey`, call
  `setPrevPuzzleKey(puzzleKey)` and `setView(DEFAULT_TRAY_VIEW)`.
- Pass `view={view}` and `onViewChange={setView}` to `<Board ... />`. Leave `TutorialScreen.tsx` unchanged.

- [ ] **Step 4: Run gates and commit**

Run:

```bash
npm run lint
./node_modules/.bin/tsc -b
./node_modules/.bin/prettier --check src/components/screens/GameScreen.tsx src/components/screens/screens.test.tsx
npx vitest run
```

Expected: all pass. Commit:

```bash
git add src/components/screens/GameScreen.tsx src/components/screens/screens.test.tsx
git commit -m "feat(screens): persist tray view across pause in GameScreen"
```

### Task 5: Stage 3 Move mode (`touch-pan-x touch-pan-y`, non-mouse guard, `cancelGesture`)

**Files:**

- Modify: `src/components/Board.tsx:80-140,189-205,322-332`
- Modify: `src/components/Board.test.tsx:384-450`
- Modify: `src/components/Board.pointer.test.tsx:27-78,99-110,320-347`

**Interfaces:**

- Consumes: `view.moveMode` (`isOverlay && view?.moveMode === true`) in `src/components/Board.tsx`.

- [ ] **Step 1: Write failing tests in `src/components/Board.test.tsx` and `src/components/Board.pointer.test.tsx`**

In `src/components/Board.pointer.test.tsx`:

- Extend `renderInteractiveBoard` `overrides` with `view: TrayView` and `onViewChange: (view: TrayView) => void` and
  forward them to `<Board />`.
- Test: with `visuals: 'overlay'` and `view: { zoom: 1, moveMode: true }`, `grid` has `touch-pan-x` and `touch-pan-y`
  and does NOT have `touch-none` (existing line 102 test keeps `touch-none` when `moveMode` is off / omitted).
- Test: in Move mode (`overlay`), `pointerDown`/`pointerEnter`/`pointerUp` with `pointerType: 'touch'` and with
  `pointerType: 'pen'` do NOT call `onTap`, `onAlt`, `onPaint`, `onPreview`, `onCrumb`, or `onCookie`, while
  `pointerType: 'mouse'` still triggers paint/tap.
- Test: toggling Move mode on mid-drag (`pointerDown` with `pointerType: 'mouse'` or `'touch'`, rerender with
  `moveMode: true`, then `pointerUp`) clears `onPreview([])` and does not call `onPaint`; turning Move mode off allows
  touch drag-painting again.

In `src/components/Board.test.tsx`:

- Test: clicking `Move` button toggles `onViewChange({ zoom, moveMode: true })`.

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/components/Board.test.tsx src/components/Board.pointer.test.tsx`
Expected: FAIL (`grid` still has `touch-none`, touch presses still paint in Move mode).

- [ ] **Step 3: Implement Move mode in `src/components/Board.tsx`**

In `src/components/Board.tsx`:

- Derive `const moveMode = isOverlay && view?.moveMode === true;`.
- Add `prevMoveModeRef = useRef(moveMode)` and a `useEffect` matching `prevVisualsRef` (lines 133–137): when
  `prevMoveModeRef.current !== moveMode`, update ref and call `cancelGesture()`.
- In `handleCellPointerDown`: if `moveMode && event.pointerType !== 'mouse'` return early before `releasePointerCapture`
  and `getMachine().down(...)`.
- On the `role="grid"` div `className`, swap `touch-none` for `touch-pan-x touch-pan-y` when `moveMode` is true.

- [ ] **Step 4: Run gates and commit**

Run:

```bash
npm run lint
./node_modules/.bin/tsc -b
./node_modules/.bin/prettier --check src/components/Board.tsx src/components/Board.test.tsx src/components/Board.pointer.test.tsx
npx vitest run
```

Expected: all pass. Commit:

```bash
git add src/components/Board.tsx src/components/Board.test.tsx src/components/Board.pointer.test.tsx
git commit -m "feat(board): add single-pointer Move pan mode"
```

### Task 6: Docs, bundle gate, and manual verification

**Files:**

- Modify (only after owner confirmation of the change list): `docs/srs.md:58-60`,
  `docs/ui-plan.md:119-121,170-173,183-200`, `docs/plan.md:89-93,105-107`, `CLAUDE.md:10-14,82-86,104-106,126-146`

- [ ] **Step 1: Run bundle gate and check size budget**

Run: `npm run build && npm run check:bundle`
Expected: initial JS stays under `450 kB` gzip and grows by less than `2 kB` over the pre-5d baseline (`100.98 kB`
post-5c; `100.82 kB` pre-5c cited in spec). Record the measured kB in `CLAUDE.md` and `docs/plan.md`.

- [ ] **Step 2: Update the approved SRS and project documents**

Apply the spec's "SRS and document change list" (using verified post-5c line numbers):

- `docs/srs.md` FR-12 (lines 58–60): clarify the `44 px` target as hit height in overlay view, reached by zooming via
  the toolbar (at most two steps), plus single-pointer Move mode, keeping the camera fixed (FR-42).
- `docs/ui-plan.md`:
  - Section 3 (`lines 119-120`, note spec said "section 4 line 120"): update `touch-action: none` to note Move mode
    swaps it for `touch-pan-x touch-pan-y`.
  - Section 4 (`lines 170-173`, note spec said `155-157`): replace `"start zoomed in"` / pinch with start-at-1, zoom
    toolbar, Move mode, and corrected hit-height figures (`39.9 px` 5x5–6x6, `36.3 px` 7x7, `32.3 px` 8x8, `29.1 px`
    9x9, `29.0 px` 10x10+).
  - Section 6 (`lines 183-200`): add the manual zoom/pan acceptance checks (360 px one-finger reach, keyboard scroll,
    200% zoom, 360×640 scroll).
- `docs/plan.md`:
  - Section 6 (`lines 89-93`): mark **5d** tray zoom and pan complete.
  - Deferrals (`lines 105-106`): remove zoom/pan deferral and update FR-12 hit-height figures with Problem 1 table.
- `CLAUDE.md`:
  - Status (`lines 10-14`): include Slice 5d tray zoom and pan complete.
  - Directory maps (`lines 82-86`, `104-105`): add `TrayViewControls.tsx` and `trayView.ts`.
  - Coverage/deferrals (`lines 126-146`): update `initial JS` kB, mark FR-12 covered via toolbar + Move mode, update
    hit-height figures (including 9x9), and move pinch zoom to Future/deferred (or keep pinch-specific note separate
    from single-pointer pan).

- [ ] **Step 3: Perform manual verification checklist**

Check every manual item in the spec Verification Plan:

1. Phone width (`360 px` viewport, `~328 px` root) at 6x6, 9x9, 12x12, 16x16: toolbar renders, two `Zoom in` taps reach
   `>= 44 px` hit height on every size, every 16x16 cell is reachable with one finger in Move mode, and canvas stays
   aligned with grid cells at zoom `1.25`, `1.56`, and `2`.
2. Accessibility: arrow keys scroll focused cells into view when zoomed, screen reader announces percentage once per
   step, Move exposes pressed state.
3. 200% browser zoom and `360 × 640 px` viewport: toolbar never overlaps tray, capped root scrolls cleanly.

- [ ] **Step 4: Run all automated gates and commit docs**

Run:

```bash
npm run lint
./node_modules/.bin/tsc -b
./node_modules/.bin/prettier --check .
npx vitest run
npx markdownlint-cli2 docs/srs.md docs/ui-plan.md docs/plan.md CLAUDE.md \
  docs/designs/phase-5d-zoom-and-pan.md docs/superpowers/plans/2026-12-02-zoom-and-pan.md
```

Expected: all pass. Commit:

```bash
git add docs/srs.md docs/ui-plan.md docs/plan.md CLAUDE.md
git commit -m "docs: record Phase 5d tray zoom and pan in SRS, UI plan, plan, and CLAUDE.md"
```
