# 2D Bento Bakery Tray Board & Responsive Layout Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or
> superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Drop all 3D Three.js rendering and board zoom/pan controls, and rebuild Crumb Tray's board and gameplay
screen as a pure 2D Bento Bakery Tray with a Two-Mode Stage responsive layout.

**Architecture:** Replace the output-only 3D `<Canvas>` + transparent overlay with a tactile CSS/SVG 2D
`Board` (`Cell` tiles inside a concentric wooden tray bezel with uniform `2px` gap and zero extra region borders).
Restructure `GameScreen` and `Hud` into a `100dvh`-fit Two-Mode Stage (vertical thumb-dock on mobile portrait;
two-column stage on laptop/desktop/landscape), remove `graphicsQuality` and WebGL/zoom plumbing, and uninstall
Three.js dependencies cleanly while keeping `src/engine/`, `src/game/`, and `src/tutorial/` rules intact.

**Tech Stack:** React 19, TypeScript (strict, no `any`), Tailwind CSS v4 (`@theme` in `src/index.css`), Zustand,
Vitest, Testing Library, ESLint (`better-tailwindcss`), Prettier.

**Spec:** `docs/superpowers/specs/2026-12-05-2d-bento-board-design.md`

## Global Constraints

- Pure 2D board only: zero `three`, `@react-three/fiber`, `@react-three/drei`, WebGL, or `src/scene/` code.
- Zero board zoom/pan controls (`TrayViewControls`, `trayView`) and zero scrollbars on the gameboard (`4x4`–`16x16`).
- Tray concentric corners: `18px` outer tray (`8px` pad) -> `10px` inner bed (`4px` pad, no `overflow-hidden`) ->
  `5px` tile radius (`3px` on `11x11+`), uniform `2px` grid gap, zero extra border around regions.
- All interactive controls meet `>= 44x44px` (`min-h-11 min-w-11`) and preserve contrast ratios in `contrast.test.ts`.
- Preserve `src/engine/` purity, `src/tutorial/` isolation rules in `eslint.config.js`, `prefers-reduced-motion`,
  colourblind patterns, drag-paint, keyboard navigation, and sound/haptics.
- Do not run `git commit` or `git push` autonomously (per `CLAUDE.md` / `AGENTS.md`).

## Review Focus

- Legacy `crumbtray:settings:v1` containing `"graphicsQuality":"low"` loads cleanly without resetting other settings
  (pinned in Task 1 `src/storage/storage.test.ts`).
- `11x11`–`16x16` dense boards render `w-full` with zero `overflow-auto`/scrollbars and `rounded-[3px]` tiles
  (pinned in Task 2 `src/components/Board.test.tsx`).
- Tray inner bed avoids `overflow-hidden` corner clipping and cells omit variable region border thickness
  (pinned in Task 2 `src/components/Board.test.tsx`).
- Cookie pop-in and hint pulse honour `prefers-reduced-motion` (`motion-reduce:animate-none`)
  (pinned in Task 2 `src/components/Board.test.tsx`).
- `WinModal` opens immediately upon solving without a 3D delay timer, and `GameScreen` exposes single accessible
  HUD/dock controls (`>= 44px` classes) across portrait and desktop layouts (pinned in Task 3 `screens.test.tsx`).

---

### Task 1: Remove `graphicsQuality` setting, 3D/zoom text strings, and 3D bundle marker checks

**Files:**
- Modify: `src/game/settings.ts`
- Modify: `src/storage/settingsStorage.ts`
- Modify: `src/components/modals/SettingsModal.tsx`
- Modify: `src/lib/text.ts`
- Modify: `scripts/check-bundle.ts`
- Modify: `src/game/core.test.ts`
- Modify: `src/storage/storage.test.ts`
- Modify: `src/components/modals/modals.test.tsx`
- Modify: `scripts/check-bundle.test.ts`

**Interfaces:**
- Produces: `Settings` (in `src/game/settings.ts`) without `graphicsQuality`; `DEFAULT_SETTINGS` without
  `graphicsQuality`.
- Produces: `parseSettings` (in `src/storage/settingsStorage.ts`) ignoring unknown legacy fields cleanly.

- [ ] **Step 1: Update failing/target tests for `Settings`, `storage`, `SettingsModal`, and `check-bundle`**

In `src/storage/storage.test.ts`, replace the `graphicsQuality` round-trip test with a migration test verifying
an envelope containing legacy `graphicsQuality: 'low'` loads all valid fields (`theme`, `volume`, `placementMode`,
etc.) cleanly without `graphicsQuality` on the returned `Settings` object.
In `src/game/core.test.ts` and `src/components/modals/modals.test.tsx`, remove `graphicsQuality` assertions and
assert `SettingsModal` `Look` tab renders `Theme` without `Graphics quality`.
In `scripts/check-bundle.test.ts` / `scripts/check-bundle.ts`, drop `WebGLRenderer` / `TrayScene` checks while
keeping `INITIAL_LIMIT_KB` (`450` kB) enforcement.

- [ ] **Step 2: Run targeted tests to verify they fail before implementation**

Run: `npx vitest run src/storage/storage.test.ts src/components/modals/modals.test.tsx scripts/check-bundle.test.ts`
Expected: FAIL because `graphicsQuality` still exists in `Settings`, `SettingsModal`, and `check-bundle.ts`.

- [ ] **Step 3: Implement settings, modal, text, and bundle-check cleanup**

1. `src/game/settings.ts`: remove `GraphicsQuality` type and `graphicsQuality` field from `Settings` &
   `DEFAULT_SETTINGS`.
2. `src/storage/settingsStorage.ts`: remove `isGraphicsQuality` and `graphicsQuality` property from `parseSettings`.
3. `src/components/modals/SettingsModal.tsx`: remove `GraphicsQuality`, `QUALITY_OPTIONS`, and the
   `Graphics quality` section in the `Look` tab.
4. `src/lib/text.ts`: remove `SCENE_FALLBACK_TEXT`, `TRAY_VIEW_LABEL`, `ZOOM_OUT_LABEL`, `ZOOM_IN_LABEL`,
   `ZOOM_FIT_LABEL`, `MOVE_MODE_LABEL`.
5. `scripts/check-bundle.ts`: remove `SCENE_ESTIMATE_KB`, `SCENE_MARKER`, `SCENE_CHUNK_RE`, and WebGL marker checks;
   keep `initialFiles`, `gzipKb`, and `INITIAL_LIMIT_KB` check.

- [ ] **Step 4: Run targeted tests to verify pass**

Run: `npx vitest run src/storage/storage.test.ts src/game/core.test.ts \
  src/components/modals/modals.test.tsx scripts/check-bundle.test.ts`
Expected: PASS (note temporarily check `screens.test.tsx` only after Task 3).

---

### Task 2: Rebuild 2D Bento Bakery Tray in `src/index.css`, `Cell.tsx`, and `Board.tsx`

**Files:**
- Modify: `src/index.css`
- Modify: `src/components/Cell.tsx`
- Modify: `src/components/Board.tsx`
- Modify: `src/components/Board.test.tsx`
- Modify: `src/components/Board.pointer.test.tsx`
- Modify: `src/test/contrast.test.ts` (verify existing tokens pass unchanged)

**Interfaces:**
- Produces:
  ```ts
  export interface BoardProps {
    readonly game: GameState;
    readonly hintCells: readonly number[];
    readonly conflictCells: readonly number[];
    readonly dragCells: readonly number[];
    readonly onCrumb: (cell: number) => void;
    readonly onCookie: (cell: number) => void;
    readonly placementMode?: PlacementMode;
    readonly patterned?: boolean;
    readonly onTap?: (cell: number) => void;
    readonly onAlt?: (cell: number) => void;
    readonly onPaint?: (cells: readonly number[], add: boolean) => void;
    readonly onPreview?: (cells: readonly number[]) => void;
    readonly onNotice?: (message: string) => void;
  }
  ```
- Produces: `CellProps` in `src/components/Cell.tsx` without `visuals` or `edges`.

- [ ] **Step 1: Write/update tests in `Board.test.tsx` and `Board.pointer.test.tsx`**

Update `Board.test.tsx` and `Board.pointer.test.tsx` to remove `visuals`, `view`, `onViewChange`, `canvas`,
`SQUASH`, `trayLayout`, `trayView`, and `TrayViewControls` tests, and add assertions for:
1. Tray renders pure 2D Bento frame without `TrayViewControls`, without `overflow-auto`, and without `scaleY`.
2. Grid has uniform `gap-[2px]`, inner bed has `p-1` (`4px`) and no `overflow-hidden`.
3. Cells have uniform rounded tile classes (`rounded-[5px]` for `size <= 10`, `rounded-[3px]` for `size >= 11`)
   and no region-edge thick borders (`border-t-2` etc. absent).
4. Cookie cell renders an inline `<svg>` token with `motion-safe:animate-[...]` / `motion-reduce:animate-none`;
   crumb cell renders centered round dot; locked cell renders red `X` `<svg>`; hinted cell renders pulsing
   outline; conflict cell renders `ring-conflict`.
5. `16x16` board renders `256` cells inside `w-full` grid with no horizontal/vertical scroll container.
6. All existing keyboard (`Arrow*`, `Space`, `Enter`) and pointer (`tap`, `double-tap`, `long-press`, `drag-paint`)
   tests pass with simplified `BoardProps`.

- [ ] **Step 2: Run Board tests to verify they fail**

Run: `npx vitest run src/components/Board.test.tsx src/components/Board.pointer.test.tsx`
Expected: FAIL due to old `BoardProps` / `overlay` / `TrayViewControls` / border classes.

- [ ] **Step 3: Add tray CSS theme tokens & keyframe in `src/index.css`**

In `src/index.css`, add light/dark Bento tray variables (`--theme-tray-wood`, `--theme-tray-rim`,
`--theme-tray-lip`, `--theme-tray-bed`) mapped into `@theme` (`--color-tray-wood`, `--color-tray-rim`,
`--color-tray-lip`, `--color-tray-bed`), plus `@keyframes cookie-pop` (`scale(0.65)` -> `scale(1)` in `180ms`)
and `@keyframes hint-pulse` while keeping all existing `--color-*` and `--theme-*` hex tokens intact so
`src/test/contrast.test.ts` continues passing.

- [ ] **Step 4: Implement 2D Bento `Cell.tsx` and `Board.tsx`**

1. `src/components/Cell.tsx`:
   - Remove `visuals` and `edges` props (`CellEdges` interface).
   - Render square button (`relative flex aspect-square items-center justify-center select-none`) with
     `REGION_BG[region]`, optional `REGION_PATTERN[region]` on `empty`/`crumb`, tile bevel
     (`shadow-[inset_0_1px_0_rgba(255,255,255,0.3),inset_0_-2px_0_rgba(61,36,16,0.15)]`),
     radius (`dense ? 'rounded-[3px]' : 'rounded-[5px]'`), conflict/hint outlines (with
     `motion-safe:animate-[hint-pulse_1.4s_ease-in-out_infinite] motion-reduce:animate-none`),
     and drag dimming (`brightness-90`).
   - Render tokens inside:
     - `crumb`: centered `size-[26%] rounded-full bg-cocoa/80 pointer-events-none`
     - `cookie`: baked chocolate-chip cookie SVG (`size-[78%] pointer-events-none drop-shadow-xs` with
       `motion-safe:animate-[cookie-pop_180ms_cubic-bezier(0.34,1.56,0.64,1)] motion-reduce:animate-none`)
     - `locked`: crisp red `X` SVG (`size-[48%] pointer-events-none`)
2. `src/components/Board.tsx`:
   - Remove `visuals`, `view`, `onViewChange`, `canvas`, `ResizeObserver`/`rootW`, `pendingScrollRef`,
     `TrayViewControls`, and all imports from `src/scene/`.
   - Wrap grid in wooden Bento tray bezel: outer tray (`rounded-[18px] border-2 border-tray-rim bg-tray-wood p-2`
     with `shadow-[0_7px_0_var(--color-tray-lip),inset_0_2px_0_rgba(255,255,255,0.32)]`), inner bed
     (`rounded-[10px] bg-tray-bed p-1`, **no `overflow-hidden`**), and `role="grid"`
     (`grid w-full grid-cols-[repeat(var(--n),minmax(0,1fr))] gap-[2px] touch-none select-none`).

- [ ] **Step 5: Run Board & contrast tests to verify pass**

Run: `npx vitest run src/components/Board.test.tsx src/components/Board.pointer.test.tsx src/test/contrast.test.ts`
Expected: PASS.

---

### Task 3: Rebuild `GameScreen.tsx`, `Hud.tsx`, `ActionToggle.tsx`, and `TutorialScreen.tsx` for Two-Mode Stage

**Files:**
- Modify: `src/components/ActionToggle.tsx`
- Modify: `src/components/Hud.tsx`
- Modify: `src/components/screens/GameScreen.tsx`
- Modify: `src/components/screens/TutorialScreen.tsx`
- Modify: `src/components/screens/screens.test.tsx`

**Interfaces:**
- Consumes: `BoardProps` from Task 2.
- Produces: `GameScreen` rendering Two-Mode Stage (`100dvh` fit) with no 3D `SceneLayer` or `TrayView` state,
  and `TutorialScreen` passing updated `BoardProps` (no `visuals` prop).

- [ ] **Step 1: Update `screens.test.tsx` for 2D-only `GameScreen` & `TutorialScreen`**

Remove `SceneLayer` / `TrayScene` mock, `mockWebgl`, `SPRINKLE_INTRO_MS` delay tests, `SCENE_FALLBACK_TEXT`,
`graphicsQuality` test, and `TrayViewControls` assertions from `src/components/screens/screens.test.tsx`.
Add/preserve tests asserting:
1. `GameScreen` renders top bar (`Home`, `Tier · #Level`, `Pause`, `Settings`), status (`cookiesPlaced / size`,
   `Hearts`, `Timer` respecting `showTimer`), `Board`, and action dock (`Crumb`/`Cookie` radio group, `Undo`,
   `Hint (N)`).
2. Solving the final cell opens `WinModal` immediately (no `600ms` 3D sprinkle delay timer).
3. Interactive buttons keep `min-h-11 min-w-11` (`>= 44px` targets) and keyboard shortcuts (`U`, `H`, `Escape`)
   work identically.
4. `TutorialScreen` renders `How to Play`, `Skip`, status prompt, and `Board` without `visuals` prop.

- [ ] **Step 2: Run `screens.test.tsx` to verify it fails before refactor**

Run: `npx vitest run src/components/screens/screens.test.tsx`
Expected: FAIL due to `SceneLayer` / `SPRINKLE_INTRO_MS` / old `BoardProps` / layout differences.

- [ ] **Step 3: Style `ActionToggle.tsx` & build `Hud.tsx` / `GameScreen.tsx` Two-Mode Stage**

1. `src/components/ActionToggle.tsx`: style as Bento segmented pill (`bg-ink/10 p-1 rounded-[15px]`) with tactile
   active pill, `min-h-11` buttons, and `Crumb` / `Cookie` labels.
2. `src/components/screens/GameScreen.tsx` & `src/components/Hud.tsx`:
   - Remove `SceneLayer`, `webgl.ts`, `SPRINKLE_INTRO_MS`, `trayView`, `flatForced`, `sceneReady`, `sceneFailed`,
     `winDelayDone`, and `delayWin` timer; show `WinModal` whenever `game.status === 'won'`.
   - Use `min-h-dvh` container with safe-area padding (`pt-[max(0.75rem,env(safe-area-inset-top))]` etc.) and
     Two-Mode Stage layout (`flex flex-col` on mobile/portrait;
     `lg:grid lg:grid-cols-[minmax(0,1fr)_320px] lg:items-center lg:gap-8` plus
     `@media (orientation: landscape) and (max-height: 500px)` side-by-side compaction):
     - **Portrait / Mobile:** Top Bar -> Status Strip (`cookiesPlaced / size`, `Hearts`, `Timer`) -> conditional
       `HintBar` -> `Board` sized by `w-full max-w-[min(100%,calc(100dvh-16rem))] mx-auto` -> Bottom Thumb Dock
       (`ActionToggle` `flex-1` + `Undo` + `Hint`).
     - **Desktop / Landscape:** Hero `Board` left (`w-full max-w-[min(72dvh,560px)] mx-auto`), Bento Control Panel
       card right (Top Bar + Tier badge — merged into 1 row on short landscape — Status, conditional `HintBar`,
       `ActionToggle`, `Undo` & `Hint`, desktop keyboard legend `hidden lg:block [@media(max-height:500px)]:hidden`).
   - Avoid duplicating store bindings or button logic by keeping `Hud` responsible for status + controls or passing
     clean layout variants (`variant="portrait" | "panel"`) without duplicating action handlers.
3. `src/components/screens/TutorialScreen.tsx`: remove `visuals="full"` prop from `<Board>` and keep `min-h-dvh`
   safe-area container matching the Bento surface.

- [ ] **Step 4: Run `screens.test.tsx` to verify pass**

Run: `npx vitest run src/components/screens/screens.test.tsx`
Expected: PASS.

---

### Task 4: Delete all 3D, WebGL, and Zoom files, uninstall Three.js packages, and verify build/lint/tests

**Files:**
- Delete: `src/scene/` (all files)
- Delete: `src/components/SceneLayer.tsx`
- Delete: `src/components/SceneLayer.test.tsx`
- Delete: `src/components/SceneErrorBoundary.tsx`
- Delete: `src/components/TrayViewControls.tsx`
- Delete: `src/components/TrayViewControls.test.tsx`
- Delete: `src/lib/webgl.ts`
- Delete: `src/lib/webgl.test.ts`
- Delete: `src/test/traySceneStub.tsx`
- Modify: `src/test/setup.ts` (remove `resetWebglForTests`)
- Modify: `eslint.config.js` (remove `src/scene/**` override blocks; keep `no-restricted-imports` against
  `three`, `three/*`, `@react-three/*`)
- Modify: `package.json` & `package-lock.json` (uninstall `three`, `@types/three`, `@react-three/fiber`,
  `@react-three/drei`)
- Modify: `CLAUDE.md` (optional/only if doc sync needed — update note or leave to user; keep `docs/` valid)

- [ ] **Step 1: Delete dead 3D/WebGL/zoom files and clean `src/test/setup.ts` + `eslint.config.js`**

Remove all listed files, remove `resetWebglForTests` from `src/test/setup.ts`, and remove `src/scene/**` override
blocks from `eslint.config.js` (keeping the `three` / `@react-three/*` ban across `src/**/*.{ts,tsx}`).

- [ ] **Step 2: Uninstall Three.js dependencies**

Run: `npm uninstall three @types/three @react-three/fiber @react-three/drei`
Expected: `package.json` and `package-lock.json` updated cleanly with zero Three.js/R3F deps.

- [ ] **Step 3: Run full verification suite**

Run in order:
1. `npx vitest run` — Expected: all tests pass.
2. `npm run build` — Expected: `tsc -b && vite build` succeeds cleanly.
3. `npm run check:bundle` — Expected: initial JS well under `450` kB limit and exits `0`.
4. `npm run lint` — Expected: 0 errors, 0 warnings.
5. `npx prettier --check .` — Expected: all checked files formatted cleanly.
6. `rg -n "three|@react-three|SceneLayer|TrayViewControls|webgl|graphicsQuality" src/ package.json` — Expected:
   zero remaining matches in runtime code/package.json (only `parseSettings` ignore comment if any, or none).
