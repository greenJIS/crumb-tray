# 2D Bento Bakery Tray Board & Responsive Layout Design

## 1. Intent & Why

Crumb Tray previously split visual presentation across an output-only 3D Three.js scene (`src/scene/`) and a
transparent 2D overlay (`Board.tsx`), plus explicit zoom/pan controls (`TrayViewControls`) to compensate for the
squashed 3D tray. That added WebGL complexity, ~250 kB of 3D dependencies, and an extra zoom UI layer.

This redesign drops all 3D rendering and board zoom/pan controls, replacing them with a purpose-built pure 2D
**Bento Bakery Tray** board and a **Two-Mode Stage** responsive layout that feels native on phones, tablets,
laptops, and desktops within a single `100dvh` viewport.

## 2. Goals, Non-Goals, and Anti-Goals

### Goals
- Remove all 3D code, Three.js/`@react-three/*` dependencies, WebGL detection/fallback, and zoom/pan UI.
- Rebuild `Board` and `Cell` as a tactile 2D Bento Bakery Tray with warm wood framing and soft pastry tiles.
- Fit gameplay cleanly inside `100dvh` without vertical scrolling on mobile portrait, landscape, tablet, and
  laptop/desktop screens.
- Preserve all existing gameplay mechanics: `5x5`–`16x16` grids, 4x4 tutorial, tap/double-tap/long-press/drag-paint,
  keyboard navigation, colourblind patterns, light/dark themes, sound/haptics, ARIA live announcements, and
  `prefers-reduced-motion`.

### Non-Goals
- Redesigning the Home screen, Settings/Win/Fail/Pause modals, or puzzle engine rules (`src/engine/`).
- Reintroducing zoom/pan or multi-touch pinch gestures.
- Changing localStorage puzzle save compatibility or breaking existing stored `crumbtray:settings:v1` payloads.

### Anti-Goals
- Clipping outer corner tiles via `overflow: hidden` on a smaller inner wrapper radius.
- Adding extra border thickness or extra gaps around/between color regions that break uniform tile rhythm.
- Letting the board push controls off-screen on 720p laptops or short mobile viewports.

## 3. Board Design: Bento Bakery Tray

### 3.1 Tray Frame & Concentric Corners
- **Wooden tray bezel:** Warm 2.5D wooden frame (`border-radius: 18px`, `padding: 8px`, `2px` darker wood rim,
  bottom lip shadow, subtle top inner highlight). Dark theme uses deeper roasted cocoa tones.
- **Inner tile bed:** Nested inside the tray (`border-radius: 10px`, `padding: 4px`, **no `overflow: hidden`**)
  with warm cocoa backing.
- **Concentric corner rule:** Keeping `4px` padding between the `10px` inner bed and `5px` tile corners prevents
  outer corner tiles from getting clipped ("crushed") at any grid size (`4x4` to `16x16`).

### 3.2 Uniform Tile Grid & Region Rendering
- **Uniform `2px` gap:** All cells sit in a CSS grid with identical `gap: 2px` across the entire board.
- **No extra region borders or gaps:** Cells do **not** apply thicker borders or extra spacing between different
  color regions. Region identity comes from the 16 distinct pastel region fills (`REGION_BG`) plus optional
  `colourblindPatterns`.
- **Always shrink-to-fit, zero scrollbars:** The grid always fills `100%` of the tray bed across every board size
  (`4x4`–`16x16`), with no horizontal or vertical scrollbars on the gameboard. On dense grids (`11x11+`), tile
  corner radius tightens slightly (`3px` vs `5px`) so tiny tiles stay crisp without excess rounding.
- **Tile surface:** Each cell is a square button (`aspect-square`) with subtle top highlight and bottom inner
  shadow bevel.

### 3.3 Tokens & Cell States
- **Empty:** Region tint (+ optional colourblind pattern).
- **Crumb:** Centered round cocoa dot (`~26%` cell width, subtle opacity) (+ optional colourblind pattern).
- **Cookie:** Classic baked chocolate-chip cookie SVG (`~78%` cell width) with warm crust fill, top arc highlight,
  chocolate chips, crisp cocoa stroke, and subtle drop shadow. Plays a short scale pop-in (`prefers-reduced-motion`
  disables animation).
- **Locked (wrong cookie):** Crisp red `X` SVG mark; cell cannot be edited.
- **Hinted cell:** High-contrast blue inset outline (`outline-focus`) with gentle pulse animation (static when
  `prefers-reduced-motion` is enabled).
- **Conflict cell:** Crisp red inset outline (`outline-conflict`) on the offending cell(s) when `showConflicts` is on.
- **Drag-paint preview:** Subtle pressed/dimmed highlight while dragging across cells.

## 4. Responsive Layout: Two-Mode Stage (`GameScreen`)

All layouts target `min-h-dvh` / `h-dvh` fit with safe-area padding (`env(safe-area-inset-*)`) and `>= 44x44px`
touch targets on all interactive controls.

### 4.1 Mobile Portrait & Portrait Tablet (`< lg` / portrait)
Vertical flex/grid column centered in the viewport (`max-w-lg mx-auto`), structured top-to-bottom:
1. **Top Bar:** Home (`‹` / icon+label), `Tier · #Level` pill, Pause (`⏸`) & Settings (`⚙`) icon buttons.
2. **Status Strip:** Compact rounded bar with cookie progress (`cookiesPlaced / gridSize`), Hearts (`lives / 3`),
   and Timer (when `showTimer` is on).
3. **Hint Banner (conditional):** Appears neatly between Status Strip and Tray when a hint is active.
4. **Bento Bakery Tray:** Square board sized via CSS `min()` against available viewport width and remaining `dvh`
   height so the bottom thumb dock never gets pushed below the fold.
5. **Bottom Thumb Dock:** Full-width thumb row containing the segmented `[ Crumb | Cookie ]` pill toggle (`flex-1`),
   `Undo` button, and `Hint (N)` button.

### 4.2 Laptop, Desktop & Landscape (`>= lg` or wide landscape)
Centered two-column Bento stage (`max-w-5xl mx-auto`):
- **Left Column (Hero Tray):** Generous square Bento Bakery Tray sized up to `min(72dvh, 560px)` so even `10x10`–
  `16x16` boards are effortless to scan and click.
- **Right Column (`~300px–340px` Bento Control Panel):** Elevated rounded card holding:
  - Top bar (`Home`, `Pause`, `Settings`) + `Tier · #Level` pill (merged into one compact row on short landscape
    viewports `max-height: 500px`, our call so controls fit without scrolling)
  - Status block (Hearts, cookie progress `placed / total`, Timer)
  - `HintBar` (when active)
  - `ActionToggle` (`Crumb` / `Cookie` segmented pill)
  - `Undo` & `Hint (N)` buttons
  - Subtle keyboard shortcut footer (`Space: Crumb · Enter: Cookie · U: Undo · H: Hint · Esc: Pause`) shown on
    tall desktop screens (`hidden` on touch/short landscape, our call)

### 4.3 Win Timing & TutorialScreen
- **Win modal timing (our call):** `WinModal` opens immediately upon solving (matching existing 2D flat mode; removes
  the 3D `SPRINKLE_INTRO_MS` delay timer from `GameScreen`), while the final cookie SVG still plays its CSS pop-in.
- **`TutorialScreen`:** Continues rendering `Board` on its fixed `4x4` tutorial puzzle with `placementMode="both"`,
  `onPaint`/`onPreview` omitted, `status` instruction banner above the tray, and `How to Play` + `Skip`/`Done`
  actions.

## 5. 3D, Zoom, and Settings Cleanup

### 5.1 Deletions
- Remove `src/scene/` (entire directory).
- Remove `src/components/SceneLayer.tsx`, `src/components/SceneLayer.test.tsx`,
  `src/components/SceneErrorBoundary.tsx`.
- Remove `src/components/TrayViewControls.tsx`, `src/components/TrayViewControls.test.tsx`.
- Remove `src/lib/webgl.ts`, `src/lib/webgl.test.ts`, and `src/test/traySceneStub.tsx`.
- Uninstall `three`, `@types/three`, `@react-three/fiber`, and `@react-three/drei` from `package.json`.
- Remove `src/scene/**` and `three` / `@react-three/*` override blocks from `eslint.config.js` (or keep a simple
  no-3D guard if desired; builder's choice).
- Update `scripts/check-bundle.ts` and `scripts/check-bundle.test.ts` to drop `TrayScene` chunk / `WebGLRenderer`
  marker checks while keeping initial bundle size verification.

### 5.2 Board & Settings API Simplification
- **`BoardProps` (`src/components/Board.tsx`):** Remove `visuals`, `view`, `onViewChange`, and `canvas`. `Board`
  always renders the 2D Bento Bakery Tray directly.
- **Settings (`src/game/settings.ts`, `src/storage/settingsStorage.ts`, `SettingsModal.tsx`):**
  - Remove `graphicsQuality` from `Settings` and `DEFAULT_SETTINGS`, and remove the `Graphics quality` control from
    `SettingsModal`'s `Look` tab.
  - `parseSettings` in `settingsStorage.ts` ignores any legacy `graphicsQuality` key in stored JSON so existing
    `crumbtray:settings:v1` entries migrate cleanly without reset.
- **Text constants (`src/lib/text.ts`):** Remove unused 3D fallback / zoom-view strings if no longer referenced.

## 6. Left to the Builder

- Exact Tailwind utility classes and CSS custom properties in `src/index.css` for light/dark tray wood and tile
  bevels (must pass existing `src/test/contrast.test.ts` checks).
- Responsive breakpoint tuning (`md`/`lg` + short-landscape media query) to guarantee `100dvh` fit across mobile,
  tablet, and 1280x720 laptop viewports.
- Updating unit/component tests (`Board.test.tsx`, `Board.pointer.test.tsx`, `screens.test.tsx`, `modals.test.tsx`,
  `storage.test.ts`, `core.test.ts`) to match the 2D-only board and removed 3D/zoom APIs.
