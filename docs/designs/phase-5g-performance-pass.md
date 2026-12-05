# Phase 5g: Performance Pass (N-4)

- **Author:** greenJIS (auto-selected per owner opt-out)
- **Status:** Approved
- **Date:** 2026-12-05

## Overview

`N-4` requires 60 fps on a mid-range phone for tray sizes up to 16x16 at default quality (`high`), a `Low` quality
setting (`FR-36` `graphics quality`) that removes shadows and reduces geometry, and drawing frames only while
animating or interacting (`frameloop="demand"`). `docs/ui-plan.md` also specifies that the board holds 60 fps in High or
auto-drops to Low.

This slice adds `graphicsQuality: 'high' | 'low'` (default `'high'`) to `Settings`, exposes it in the `Look` tab of
`SettingsModal`, implements Low quality in the 3D scene (removing cookie blob shadows, swapping in low-poly geometries,
dropping secondary fill/hemisphere lights, and clamping `dpr` to `1`), optimizes React/R3F re-renders in High quality,
and adds a pure active-animation frame-budget monitor (`src/scene/model/frameBudget.ts`) wired into `useSceneFrames`
that auto-drops from High to Low with a toast notice if sustained slow frames occur.

## Goals

- Persist `graphicsQuality: 'high' | 'low'` (default `'high'`) in `crumbtray:settings:v1` (`SETTINGS_VERSION = 1`).
- Expose `Graphics quality` (`High`, `Low`) in `SettingsModal` -> `Look` tab.
- In `Low` quality (`N-4`): omit cookie blob shadows, use low-poly cookie/eye/mouth/chip/crumb/sprinkle geometries,
  use a single key directional light + ambient light, and clamp canvas `dpr={1}`.
- In `High` quality: memoize 3D subcomponents (`Tray`, `Dough`, `Cookie`, `Crumbs`, `Sprinkles`) and eliminate inline
  ref-callback allocations per `CookieUnit` so 16x16 trays avoid unnecessary work on cell updates.
- Measure frame times only across consecutive active-animation frames (respecting `frameloop="demand"` and ignoring
  idle gaps or hidden tabs) via pure `createFrameBudget`, triggering `onLowFps` once when sustained slow frames occur in
  `'high'` quality so `GameScreen` switches to `'low'` and notifies the player.

## Non-Goals

- Changing `frameloop="demand"` to continuous rendering.
- WebGL context recreation on quality toggle (quality switches DPR, lights, shadows, and geometries live without
  tearing down the canvas).
- Real-device automated mobile browser lab runs in CI (covered by pure frame-budget tests + manual checklist item 9).

## Decisions

1. **Settings & Storage (`SETTINGS_VERSION = 1`).** `Settings` gains `graphicsQuality: 'high' | 'low'` (`'high'`
   default). `parseSettings` validates `'high' | 'low'` with per-field fallback to `'high'`.
2. **Pre-allocated shared low-poly geometries (`Cookie.tsx`, `Crumbs.tsx`, `Sprinkles.tsx`).** Both high-poly and
   low-poly `BufferGeometry` instances are created once at module load, so toggling `quality` swaps geometry references
   with zero allocation or disposal churn and zero WebGL context loss.
3. **Pure frame-budget monitor in `src/scene/model/frameBudget.ts`.** Follows `src/scene/model/` purity rules (no React,
   Three, or Zustand). Ignores idle/tab-switch gaps (`deltaMs > 250`) and the first `2` warmup frames (shader compile),
   then averages a rolling window of `12` consecutive active-animation frame deltas; when average exceeds `24` ms
   (`< ~41.7` fps), reports `dropped = true` once per reset.
4. **Auto-drop wiring.** `useSceneFrames` records frame deltas only when the previous `useFrame` also had active tweens
   (`wasActiveRef`) and `document.visibilityState !== 'hidden'`. When `quality === 'high'` and `frameBudget` triggers,
   `TrayScene` calls `onLowFps?.()`, and `GameScreen` sets `graphicsQuality: 'low'` + shows a toast notice. Toggling
   back to `'high'` resets the budget monitor on re-entry.

## Verification Plan

- Unit tests: `src/scene/model/frameBudget.test.ts`, `src/storage/storage.test.ts`, `src/game/core.test.ts`,
  `src/components/modals/modals.test.tsx`, `src/components/screens/screens.test.tsx`, `src/components/SceneLayer.test.tsx`.
- Gates: `npm run lint`, `./node_modules/.bin/tsc -b`, `./node_modules/.bin/prettier --check .`, `npx vitest run`,
  `npm run build && npm run check:bundle`, `npx markdownlint-cli2`.
