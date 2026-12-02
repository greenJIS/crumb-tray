# Sound and Vibration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or
> superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add Web Audio synthesized sound effects (`FR-45`), Vibration API haptics, persisted `sound`/`volume`/
`vibration` settings (`FR-36`), and a `Sound` tab in `SettingsModal`.

**Architecture:** `src/lib/sound.ts` and `src/lib/haptics.ts` wrap Web Audio API and `navigator.vibrate` behind
injectable/guarded helpers. `src/lib/feedback.ts` classifies `(prevGame, nextGame, prevHint, nextHint)` transitions
purely into `FeedbackKind | null`, `useGameFeedback` triggers audio/haptics from `GameScreen` and `TutorialScreen`,
and `SettingsModal` adds the `Sound` tab.

**Tech Stack:** React 19, strict TypeScript (no `any`), Vite, Tailwind CSS v4, Zustand, Vitest 5 with jsdom, ESLint,
Prettier.

**Spec:** `docs/designs/phase-5e-sound-and-vibration.md` (Status: Approved).

## Global Constraints

- Node 24, npm. Relative imports use explicit `.ts` and `.tsx` extensions.
- Strict TypeScript, no `any`, avoid `as` casts. Tailwind v4 utilities only; tokens live in `src/index.css`.
- Prettier defaults. Markdown lines at most 120 characters and strict markdownlint.
- `src/game/**` stays pure TS. `src/tutorial/**` stays isolated (`no-restricted-imports`). No `Math.random`.
- Gates: `npm run lint`, `./node_modules/.bin/tsc -b`, `./node_modules/.bin/prettier --check .`, `npx vitest run`,
  `npm run build && npm run check:bundle`.

## Review Focus

1. Initial mount, reload, resume from pause, timer ticks (`elapsedMs`), `closeHint()`, `retry`, and `newPuzzle` must
   emit zero sounds or vibrations. Task 2 tests this.
2. Muted (`sound: false`) or `volume <= 0` must never construct or touch `AudioContext`; `vibration: false` or missing
   `navigator.vibrate` must no-op safely. Task 1 tests this.
3. Invalid stored `volume` (`NaN`, `-5`, `150`, `'loud'`) or missing `sound`/`vibration` fields in `crumbtray:settings:v1`
   must fall back per field to defaults (`true`, `60`, `true`) without bumping `SETTINGS_VERSION = 1`. Task 3 tests this.
4. `GameScreen` must call `useGameFeedback` above `if (game === null) return null;` so hook order stays constant and
   `won` fires `'win'` once (not repeated when `winDelayDone` flips). Tasks 2 and 5 test this.
5. `SettingsModal` tab strip (`Play`, `Sound`, `Data`) must keep `Replay tutorial` visible only on `Play` when
   `onReplayTutorial` is provided and keep `Reset stats` two-tap confirmation on `Data`. Task 4 tests this.

---

### Task 1: Web Audio synthesizer (`src/lib/sound.ts`) and haptics (`src/lib/haptics.ts`)

**Files:**

- Create: `src/lib/sound.ts`, `src/lib/sound.test.ts`, `src/lib/haptics.ts`, `src/lib/haptics.test.ts`

**Interfaces:**

- Produces (`src/lib/sound.ts`): `export type FeedbackKind = 'cookie' | 'crumb' | 'erase' | 'wrong' | 'hint' | 'undo' |
  'win' | 'fail';`, `export interface SoundOptions { readonly sound?: boolean; readonly volume?: number; }`,
  `export const sound = { setAudioContext, getAudioContext, play(kind: FeedbackKind, opts?: SoundOptions): void }`.
- Produces (`src/lib/haptics.ts`): `export const haptics = { tap(kind?: FeedbackKind, enabled?: boolean): void }`.

- [ ] **Step 1:** Write failing unit tests in `src/lib/sound.test.ts` and `src/lib/haptics.test.ts` covering all 8
  `FeedbackKind` events, `sound: false` / `volume: 0` skipping `AudioContext`, suspended context `resume()`, noise buffer
  reuse per context, error swallowing, `vibration: false` / missing `navigator.vibrate`, and pattern lookup.
- [ ] **Step 2:** Run `npx vitest run src/lib/sound.test.ts src/lib/haptics.test.ts` and watch them fail.
- [ ] **Step 3:** Implement `src/lib/sound.ts` (oscillators + deterministic-LCG noise buffer cached in `WeakMap`) and
  `src/lib/haptics.ts`.
- [ ] **Step 4:** Run `npm run lint`, `./node_modules/.bin/tsc -b`, `./node_modules/.bin/prettier --check`, and
  `npx vitest run src/lib/sound.test.ts src/lib/haptics.test.ts`.

### Task 2: Pure `feedbackKind` classifier (`src/lib/feedback.ts`) and `useGameFeedback` hook

**Files:**

- Create: `src/lib/feedback.ts`, `src/lib/feedback.test.ts`, `src/hooks/useGameFeedback.ts`
- Modify: `src/hooks/hooks.test.tsx`

**Interfaces:**

- Consumes: `FeedbackKind`, `sound` (`src/lib/sound.ts`), `haptics` (`src/lib/haptics.ts`), `GameState` (`src/game/types.ts`),
  `Hint` (`src/game/hints.ts`), `Settings` (`src/game/settings.ts`).
- Produces (`src/lib/feedback.ts`): `feedbackKind(prev: GameState | null, next: GameState, prevHint: Hint | null, hint:
  Hint | null): FeedbackKind | null`.
- Produces (`src/hooks/useGameFeedback.ts`): `FeedbackSettings = Pick<Settings, 'sound' | 'volume' | 'vibration'>`,
  `useGameFeedback(game: GameState | null, hint: Hint | null, settings: FeedbackSettings): void`.

- [ ] **Step 1:** Write failing tests in `src/lib/feedback.test.ts` (null prev, puzzle switch, retry, timer tick,
  non-playing prev, wrong cookie, last-life fail, win, undo, place cookie, remove cookie -> erase, add crumb, remove
  crumb -> erase, hint request, applyHint win/cookie/crumb/erase, closeHint -> null) and in `src/hooks/hooks.test.tsx`
  (calls `sound.play` and `haptics.tap` with latest settings; no-op on tick/remount/non-playing).
- [ ] **Step 2:** Run `npx vitest run src/lib/feedback.test.ts src/hooks/hooks.test.tsx` and watch them fail.
- [ ] **Step 3:** Implement `src/lib/feedback.ts` and `src/hooks/useGameFeedback.ts`.
- [ ] **Step 4:** Run `npm run lint`, `./node_modules/.bin/tsc -b`, `./node_modules/.bin/prettier --check`, and
  `npx vitest run src/lib/feedback.test.ts src/hooks/hooks.test.tsx`.

### Task 3: `sound`, `volume`, and `vibration` settings and storage

**Files:**

- Modify: `src/game/settings.ts`, `src/storage/settingsStorage.ts`, `src/storage/storage.test.ts`,
  `src/game/core.test.ts`, `src/components/modals/modals.test.tsx`

**Interfaces:**

- Produces: `Settings.sound: boolean` (`true`), `Settings.volume: number` (`60`), `Settings.vibration: boolean` (`true`)
  with per-field clamped/validated fallbacks in `parseSettings` (`SETTINGS_VERSION = 1`).

- [ ] **Step 1:** Update `src/game/core.test.ts`, `src/storage/storage.test.ts`, and `src/components/modals/modals.test.tsx`
  whole-`Settings` assertions and add `sound`/`volume`/`vibration` storage fallback/clamping tests (`NaN`, `-5`, `150`,
  fractional rounding, non-boolean `sound`/`vibration`).
- [ ] **Step 2:** Run `npx vitest run src/storage/storage.test.ts src/game/core.test.ts` and `./node_modules/.bin/tsc -b`
  to verify RED.
- [ ] **Step 3:** Implement the fields and `parseSettings` validation in `src/game/settings.ts` and
  `src/storage/settingsStorage.ts`.
- [ ] **Step 4:** Run `npm run lint`, `./node_modules/.bin/tsc -b`, `./node_modules/.bin/prettier --check`, and
  `npx vitest run`.

### Task 4: Add `Sound` tab to `SettingsModal`

**Files:**

- Modify: `src/components/modals/SettingsModal.tsx`, `src/components/modals/modals.test.tsx`

**Interfaces:**

- Consumes: `Settings.sound`, `Settings.volume`, `Settings.vibration` via `useSettingsStore`.

- [ ] **Step 1:** Write failing tests in `src/components/modals/modals.test.tsx` for the `Sound` tab (`Sound` switch,
  `Volume` slider `0..100`, `Vibration` switch persisting to store and `loadSettings()`, `Replay tutorial` hidden on
  `Sound` tab).
- [ ] **Step 2:** Run `npx vitest run src/components/modals/modals.test.tsx` to verify RED.
- [ ] **Step 3:** Add `'sound'` tab (`Play`, `Sound`, `Data` in `grid-cols-3`) and `Sound` tab panel controls in
  `src/components/modals/SettingsModal.tsx`.
- [ ] **Step 4:** Run `npm run lint`, `./node_modules/.bin/tsc -b`, `./node_modules/.bin/prettier --check`, and
  `npx vitest run src/components/modals/modals.test.tsx`.

### Task 5: Wire `useGameFeedback` in `GameScreen` and `TutorialScreen`

**Files:**

- Modify: `src/components/screens/GameScreen.tsx`, `src/components/screens/TutorialScreen.tsx`,
  `src/components/screens/screens.test.tsx`

- [ ] **Step 1:** Write failing tests in `src/components/screens/screens.test.tsx` verifying `GameScreen` and
  `TutorialScreen` trigger `sound.play` and `haptics.tap` on gameplay actions using current `useSettingsStore` values,
  and stay silent on timer ticks and initial render.
- [ ] **Step 2:** Run `npx vitest run src/components/screens/screens.test.tsx` to verify RED.
- [ ] **Step 3:** Call `useGameFeedback(game, hint, settings)` before the `game === null` guard in `GameScreen.tsx` and
  `useGameFeedback(game, null, settings)` in `TutorialScreen.tsx`.
- [ ] **Step 4:** Run `npm run lint`, `./node_modules/.bin/tsc -b`, `./node_modules/.bin/prettier --check`, and
  `npx vitest run`.

### Task 6: Docs, bundle gate, and whole-branch review

**Files:**

- Modify: `docs/srs.md`, `docs/ui-plan.md`, `docs/plan.md`, `CLAUDE.md`

- [ ] **Step 1:** Run `npm run build && npm run check:bundle` and verify initial JS stays under `450 kB` (and within
  `+3 kB` of `101.98 kB`).
- [ ] **Step 2:** Update `docs/srs.md` (`FR-36`, `FR-45`), `docs/ui-plan.md` (`2.4 Modals` Sound tab), `docs/plan.md`
  (Phase 5e complete), and `CLAUDE.md` (Status, `src/lib/` + `src/hooks/` maps, coverage/deferrals).
- [ ] **Step 3:** Run `npm run lint`, `./node_modules/.bin/tsc -b`, `./node_modules/.bin/prettier --check .`,
  `npx markdownlint-cli2`, and full `npx vitest run`.
- [ ] **Step 4:** Run a fresh whole-branch code review over `git diff` + untracked files.
