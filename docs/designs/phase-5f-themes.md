# Phase 5f: Themes (Light, Dark, System)

- **Author:** greenJIS (auto-selected per owner opt-out)
- **Status:** Approved
- **Date:** 2026-12-05

## Overview

`FR-36` specifies a persisted `theme` setting (`light`, `dark`), and `docs/ui-plan.md` reserves the `Look` tab in
`SettingsModal` (`Play`, `Look`, `Sound`, `Data`). Until now the entire UI and 3D lighting used a single light cream
palette (`#fbf3e4` / `#5a3a1a`).

This slice adds a `theme` setting (`'system' | 'light' | 'dark'`, default `'system'`) persisted in
`crumbtray:settings:v1`, FOUC-free `<meta name="color-scheme">` syncing in `index.html` and `useTheme`, semantic
light/dark UI tokens in `src/index.css` using `light-dark()` (while keeping the 16 pastel dough region colours and
board cocoa ink invariant for contrast), dark-mode evening lighting and walnut tray tint in `TrayScene` / `Tray`, and a
`Look` tab in `SettingsModal`.

## Goals

- Support `'system'`, `'light'`, and `'dark'` themes, defaulting to `'system'` so the OS `prefers-color-scheme` is
  respected automatically and manual overrides persist in `crumbtray:settings:v1` (`SETTINGS_VERSION = 1`).
- Prevent first-paint flash of the wrong theme via `<meta name="color-scheme">` and a minimal inline script in
  `index.html`.
- Keep >= 4.5:1 text contrast and >= 3:1 focus/border/heart contrast across both light and dark UI palettes, tested in
  `src/test/contrast.test.ts`.
- Keep the 16 pastel dough colours (`--color-region-0` to `--color-region-15`), colourblind patterns, and board ink
  (`cocoa`, `cocoa-deep`, `conflict`, `focus`) unchanged so board legibility never regresses in dark mode.
- Soften 3D lighting and darken tray wood in dark mode so the 3D tray feels warm and cohesive against the dark surface.
- Add the `Look` tab to `SettingsModal` (`Play`, `Look`, `Sound`, `Data`) without breaking existing `Play`/`Sound`/`Data`
  controls or tests.

## Non-Goals

- Dark-mode recolouring of the 16 pastel region dough colours (`REGION_HEX`).
- Left-handed layout, persisted reduce-motion, or player name settings (remain deferred).
- Graphics quality setting and frame-rate monitoring (handled in Phase 5g).

## Decisions

1. **Tri-state `ThemeMode = 'system' | 'light' | 'dark'` (default `'system'`).** Matches modern `color-scheme` best
   practice: follows OS preference out of the box and lets users pin Light or Dark in `SettingsModal` -> `Look`.
   `parseSettings` falls back per field to `'system'` for missing or invalid values without bumping `SETTINGS_VERSION`.
2. **FOUC-safe `<meta name="color-scheme">` + CSS `light-dark()`.** `index.html` declares
   `<meta name="color-scheme" content="light dark">` followed by a tiny `try/catch` inline script reading `theme` from
   `crumbtray:settings:v1`. `src/index.css` maps `:root:has(> head > meta[name='color-scheme'][content='dark'|'light'])`
   to `color-scheme` and provides semantic `--color-surface`, `--color-ink`, `--color-ink-deep`, `--color-accent`,
   `--color-ui-focus`, `--color-danger-bg`, `--color-danger-border`, `--color-danger-text`, and `--color-heart` tokens.
3. **Separate UI chrome tokens from board tokens.** All screens, HUD, modals, and toast use the semantic UI tokens.
   `Board` and `Cell` keep `--color-cocoa`, `--color-cocoa-deep`, `--color-focus`, `--color-conflict`, and
   `--color-region-*` so pastel dough tiles always keep dark cocoa ink and patterns in both themes.
4. **3D evening lighting and walnut tray in dark mode.** `TrayScenePropsShape` gains optional `theme?: 'light' | 'dark'`
   (default `'light'`). In `'dark'`, `TrayScene` softens ambient/directional lights to warm evening tones and `Tray`
   shifts wood colours to darker roasted walnut (`#4a2d16` / `#684020`), calling `invalidate()`.
5. **`useTheme` hook (`src/hooks/useTheme.ts`) + pure helper (`src/lib/theme.ts`).** Subscribes to
   `(prefers-color-scheme: dark)` via `useSyncExternalStore`, keeps `<meta name="color-scheme">` synced, and returns the
   resolved `'light' | 'dark'` theme for `GameScreen` -> `SceneLayer` -> `TrayScene`.

## Verification Plan

- Unit tests: `src/lib/theme.test.ts`, `src/hooks/hooks.test.tsx`, `src/storage/storage.test.ts`,
  `src/game/core.test.ts`, `src/test/contrast.test.ts`, `src/components/modals/modals.test.tsx`,
  `src/components/screens/screens.test.tsx`.
- Gates: `npm run lint`, `./node_modules/.bin/tsc -b`, `./node_modules/.bin/prettier --check .`, `npx vitest run`,
  `npm run build && npm run check:bundle`, `npx markdownlint-cli2`.
