# Themes and Performance Pass Implementation Plan (Slices 5f and 5g)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or
> superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deliver Phase 5f (Themes: `system`/`light`/`dark`, FOUC-free `<meta name="color-scheme">`, semantic UI
tokens, 3D dark lighting/tray, `Look` tab) and Phase 5g (Performance pass: `graphicsQuality` `'high'`/`'low'`, `Low`
shadow removal & geometry reduction, memoized scene subtrees, and active-tween frame-budget auto-drop).

**Specs:** `docs/designs/phase-5f-themes.md`, `docs/designs/phase-5g-performance-pass.md` (Status: Approved).

## Global Constraints

- Node 24, npm. Relative imports use explicit `.ts` and `.tsx` extensions.
- Strict TypeScript, no `any`. Tailwind v4 utilities only; tokens live in `src/index.css`.
- Prettier defaults. Markdown lines at most 120 characters and strict markdownlint.
- `src/game/**` stays pure TS. `src/scene/model/**` stays pure TS (no React/Three/Zustand).
- Gates: `npm run lint`, `./node_modules/.bin/tsc -b`, `./node_modules/.bin/prettier --check .`, `npx vitest run`,
  `npm run build && npm run check:bundle`, `npx markdownlint-cli2`.

---

### Task 1 (5f): `theme` setting, storage, `src/lib/theme.ts`, and `src/hooks/useTheme.ts`

- **Files:** `src/game/settings.ts`, `src/storage/settingsStorage.ts`, `src/lib/theme.ts`, `src/hooks/useTheme.ts`,
  `src/lib/theme.test.ts`, `src/hooks/hooks.test.tsx`, `src/storage/storage.test.ts`, `src/game/core.test.ts`
- [ ] Write failing tests for `ThemeMode`, `resolveTheme`, `applyThemeMeta`, `useTheme`, and `parseSettings` fallback.
- [ ] Implement `ThemeMode` in `settings.ts`, `parseSettings` validation, `src/lib/theme.ts`, and `src/hooks/useTheme.ts`.
- [ ] Verify targeted tests pass.

### Task 2 (5f): `index.html` FOUC script, `src/index.css` light/dark tokens, UI components, and contrast tests

- **Files:** `index.html`, `src/index.css`, `src/test/contrast.ts`, `src/test/contrast.test.ts`, `src/App.tsx`,
  `src/components/screens/HomeScreen.tsx`, `src/components/screens/GameScreen.tsx`,
  `src/components/screens/TutorialScreen.tsx`, `src/components/Hud.tsx`, `src/components/Hearts.tsx`,
  `src/components/HintBar.tsx`, `src/components/ActionToggle.tsx`, `src/components/TrayViewControls.tsx`,
  `src/components/Toast.tsx`, `src/components/Modal.tsx`, `src/components/modals/WinModal.tsx`,
  `src/components/modals/FailModal.tsx`, `src/components/modals/PauseModal.tsx`,
  `src/components/modals/SettingsModal.tsx`
- [ ] Update `contrast.ts`/`contrast.test.ts` to verify both light and dark UI tokens >= 4.5:1 text and >= 3:1
  focus/danger/heart while keeping all board region tests passing.
- [ ] Add `<meta name="color-scheme">` + FOUC script to `index.html`, semantic UI tokens to `src/index.css`, and apply
  them across screens/components/modals while keeping `Board`/`Cell` board tokens untouched.
- [ ] Hook `useTheme(theme)` in `App.tsx` and pass resolved theme from `GameScreen` to `SceneLayer`.

### Task 3 (5f): 3D Scene dark theme & `SettingsModal` `Look` tab

- **Files:** `src/scene/types.ts`, `src/scene/TrayScene.tsx`, `src/scene/render/Tray.tsx`,
  `src/components/modals/SettingsModal.tsx`, `src/components/modals/modals.test.tsx`,
  `src/components/screens/screens.test.tsx`
- [ ] Update `TrayScene` lighting and `Tray` walnut colours when `theme === 'dark'`.
- [ ] Add `Look` tab (`Play`, `Look`, `Sound`, `Data`) to `SettingsModal` with `Theme` (`System`, `Light`, `Dark`).
- [ ] Run tests and lint.

### Task 4 (5g): `graphicsQuality` setting, storage, `Look` tab control, and `frameBudget`

- **Files:** `src/game/settings.ts`, `src/storage/settingsStorage.ts`, `src/scene/model/frameBudget.ts`,
  `src/scene/model/frameBudget.test.ts`, `src/components/modals/SettingsModal.tsx`,
  `src/components/modals/modals.test.tsx`, `src/storage/storage.test.ts`, `src/game/core.test.ts`
- [ ] Write failing tests for `graphicsQuality` (`'high' | 'low'`), storage fallback, `createFrameBudget`, and `Look`
  tab `Graphics quality` radio group.
- [ ] Implement `graphicsQuality`, `createFrameBudget`, and `Look` tab control.

### Task 5 (5g): 3D `Low` quality mode, High-quality memoization, and `onLowFps` auto-drop

- **Files:** `src/scene/types.ts`, `src/scene/render/useSceneFrames.ts`, `src/scene/render/Cookie.tsx`,
  `src/scene/render/Crumbs.tsx`, `src/scene/render/Sprinkles.tsx`, `src/scene/render/Dough.tsx`,
  `src/scene/render/Tray.tsx`, `src/scene/TrayScene.tsx`, `src/components/screens/GameScreen.tsx`,
  `src/components/screens/screens.test.tsx`, `src/test/traySceneStub.tsx`
- [ ] Implement low-poly shared geometries + shadow removal + reduced lights + `dpr={1}` when `quality === 'low'`,
  memoize scene children, remove inline `CookieUnit` ref closure, wire `createFrameBudget` in `useSceneFrames` ->
  `TrayScene` -> `GameScreen` (`onLowFps`).
- [ ] Update `docs/srs.md`, `docs/ui-plan.md`, `docs/plan.md`, `CLAUDE.md` and run all verification gates.
