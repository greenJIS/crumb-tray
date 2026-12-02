# Colourblind Patterns Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or
> superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add 16 CSS-gradient region patterns controlled by a default-on `colourblindPatterns` setting across overlay,
full, and tutorial views.

**Architecture:** Eight shape `@utility` rules and two weight `@utility` rules in `src/index.css` use
`--color-cocoa-deep` and are mapped to the 16 regions via `REGION_PATTERN` in `src/components/regionStyles.ts`. `Cell`
applies the pattern class on the button itself for `empty` and `crumb` states when `patterned` is true, fed from
`Settings.colourblindPatterns` through `GameScreen`, `TutorialScreen`, and `Board`, with a switch in `SettingsModal`.

**Tech Stack:** React 19, strict TypeScript (no `any`), Vite, Tailwind CSS v4 (`@utility`), Zustand, Vitest 5 with
jsdom, ESLint (`better-tailwindcss`), Prettier.

**Spec:** `docs/designs/phase-5c-colourblind-patterns.md` (Status: Approved). Section names below refer to it.

## Global Constraints

- Node 24, npm. Relative imports use explicit `.ts` and `.tsx` extensions.
- Strict TypeScript, no `any`, avoid `as` casts. Tailwind v4 utilities only; tokens and `@utility` rules live in
  `src/index.css` (no `tailwind.config.ts`).
- Prettier defaults. Markdown lines at most 120 characters and strict markdownlint.
- `src/game/**` stays pure TS (no `react`, `zustand`, or DOM). `src/tutorial/**` is untouched.
- Commit messages follow `type(scope): summary`; body lines at most 100 characters. Never add a `Co-Authored-By` or
  Claude/Anthropic attribution trailer. Stage specific files, never `git add -A`. Never use `--no-verify`.
- No worktree and no feature branch. Work and commit directly on `main` (not protected in this project, see
  `CLAUDE.md`) only when executing the plan.
- Gates before each commit: `npm run lint`, `./node_modules/.bin/tsc -b`,
  `./node_modules/.bin/prettier --check <touched files>`, and `npx vitest run`.
- Exact values: ink token `--color-cocoa-deep: #3d2410`; tile `8px`; `--pw` is `1px` (`pattern-thin`) / `2px`
  (`pattern-thick`); `--pc` is `4px` (`pattern-thin`) / `6px` (`pattern-thick`); setting `colourblindPatterns` defaults
  to `true`; `SETTINGS_VERSION` stays `1`; initial JS growth < `1 kB` over `100.82 kB` baseline (`limit: 450 kB`).

## Review Focus

1. Stored `crumbtray:settings:v1` records from before Phase 5c (missing `colourblindPatterns`) or with non-boolean
   values (`'maybe'`, `3`) must load `colourblindPatterns: true` without dropping valid fields. Task 3 tests this.
2. `cookie` and `locked` cells (and any cell when `patterned` is `false` or omitted) must never get a `pattern-*` class
   in either `full` or `overlay` mode, while `empty` and `crumb` cells get `REGION_PATTERN[region]` without adding child
   `<span>` nodes. Task 4 tests this.
3. An out-of-range region index (`>= 16`) on `Cell` with `patterned={true}` must fall back cleanly (`''`) without adding
   `'undefined'` to `className`. Task 4 tests this.
4. `GameScreen` and `TutorialScreen` must read `colourblindPatterns` before any early return (`game === null`) so hook
   order stays constant, and toggling the setting must add or clear patterns live. Task 5 tests this.
5. Tailwind v4 must emit `--color-cocoa-deep` and all 10 `pattern-*` utilities in the built CSS (`REGION_PATTERN` uses
   literal strings only) while initial JS stays within `+1 kB` of `100.82 kB`. Tasks 2 and 7 check this.

---

### Task 1: Stage 1 mock, close-pair script, and ink contrast test

**Files:**

- Create: `scripts/colour-pairs.ts`
- Modify: `src/test/contrast.test.ts:57-66`
- Modify (status note after mock pass): `docs/designs/phase-5c-colourblind-patterns.md:4`
- Scratchpad (outside repo, do not commit): rendered 32 × 29 px mock HTML

**Interfaces:**

- Consumes: `REGION_HEX` from `src/components/regionStyles.ts`; `token()` and `contrastRatio()` in
  `src/test/contrast.test.ts`.
- Produces: `scripts/colour-pairs.ts` runnable via `node scripts/colour-pairs.ts`, printing the 40 close pairs (CIE76
  distance < 15 under Machado 2009 protanopia/deuteranopia/tritanopia at severity `1.0`, clamped to `[0, 1]` linear
  RGB) to paste into Task 2; contrast gate for `cocoa-deep` against all 16 region tokens.

- [ ] **Step 1: Add the `cocoa-deep` contrast test in `src/test/contrast.test.ts`**

Add one `it` block inside `describe('theme contrast')` after the `conflict` test (lines 57–65):

```ts
it('meets at least 3:1 for cocoa-deep on each region-0 to region-15', () => {
  const cocoaDeep = token('cocoa-deep');
  for (const region of REGIONS) {
    expect(
      contrastRatio(cocoaDeep, token(region)),
      `cocoa-deep on ${region}`,
    ).toBeGreaterThanOrEqual(3);
  }
});
```

- [ ] **Step 2: Run the contrast test**

Run: `npx vitest run src/test/contrast.test.ts`
Expected: PASS (`cocoa-deep` and `region-0`..`region-15` already exist in `src/index.css`; minimum ratio is `6.5` on
`region-1`).

- [ ] **Step 3: Create `scripts/colour-pairs.ts`**

Import `REGION_HEX` from `../src/components/regionStyles.ts`. Implement sRGB linearization (`s <= 0.04045 ? s / 12.92 :
((s + 0.055) / 1.055) ** 2.4`), the three Machado 2009 severity `1.0` linear-RGB 3×3 matrices (protanopia, deuteranopia,
tritanopia) with each simulated channel clamped to `[0, 1]`, sRGB-to-XYZ (D65 white `0.95047, 1.00000, 1.08883`),
XYZ-to-Lab, and CIE76 Euclidean distance. Export or run at top level (guarded by `import.meta.url` or main call like
`scripts/build-seedbank.ts`) to print all `[i, j]` pairs with `i < j` whose minimum distance across the three
deficiencies is `< 15`, plus counts below `10` and `15`.

- [ ] **Step 4: Run `scripts/colour-pairs.ts` and verify output**

Run: `node scripts/colour-pairs.ts`
Expected: prints `40` pairs below distance `15` (`18` below `10`), including `[4, 7]`, `[6, 11]`, `[0, 5]`, `[8, 13]`,
and `[2, 10]`. Keep the 40-pair list for Task 2.

- [ ] **Step 5: Build and review the scratchpad 32 × 29 px mock (Stage 1 Pass Rule)**

Create a throwaway HTML file outside the repo (for example `/tmp/pattern-mock.html`) rendering all 16 styles from the
Decision 3 table at `32px` × `29px` using the gradients in Detailed Implementation Plan ("Pattern gradients") with
`#3d2410` ink over light dough (`#f6e7b4`) and dark dough (`#d3a67c`), alongside a crumb dot (`8px` `#5a3a1a`), a
cookie ring (`24px` `#d99a4e` with `2px` `#5a3a1a` border), and a lock X (`14px` crossed `#5a3a1a` bars).

**Pass rule:** A reviewer inspects a 1x-scale screenshot of the mock and confirms:

1. All 8 shapes (`pattern-h`, `pattern-v`, `pattern-d1`, `pattern-d2`, `pattern-cross`, `pattern-check`, `pattern-grid`,
   `pattern-ring`) are distinguishable at 32 × 29 px on both light and dark dough.
2. `pattern-ring` is not mistaken for the cookie ring, and `pattern-cross` is not mistaken for the lock X.

If any two shapes fail, replace one with the spare shape (wide stripes at 22.5 deg), update the Decision 3 assignment so
close pairs still have 0 shape collisions, re-verify the mock screenshot, and record the mock result as one line in
`docs/designs/phase-5c-colourblind-patterns.md` Status. Do not proceed to Task 2 until this pass rule passes.

- [ ] **Step 6: Run gates and commit Stage 1**

Run:

```bash
npm run lint
./node_modules/.bin/tsc -b
./node_modules/.bin/prettier --check scripts/colour-pairs.ts src/test/contrast.test.ts
npx vitest run
```

Expected: all pass. Commit only repo files:

```bash
git add scripts/colour-pairs.ts src/test/contrast.test.ts docs/designs/phase-5c-colourblind-patterns.md
git commit -m "test(a11y): add close-pair script and cocoa-deep region contrast test"
```

### Task 2: Pattern CSS utilities and `REGION_PATTERN`

**Files:**

- Modify: `src/index.css:26-32`
- Modify: `src/components/regionStyles.ts:20-37`
- Modify: `src/components/regionStyles.test.ts:1-34`

**Interfaces:**

- Consumes: 40 close pairs printed by `scripts/colour-pairs.ts` in Task 1.
- Produces: `@utility` rules `pattern-thin`, `pattern-thick`, `pattern-h`, `pattern-v`, `pattern-d1`, `pattern-d2`,
  `pattern-cross`, `pattern-check`, `pattern-grid`, `pattern-ring` in `src/index.css`; `export const REGION_PATTERN:
  readonly string[]` (16 literal two-class strings) in `src/components/regionStyles.ts`.

- [ ] **Step 1: Write failing tests in `src/components/regionStyles.test.ts`**

Import `REGION_PATTERN` from `./regionStyles.ts`. Add assertions in `describe('regionStyles')`:

```ts
const SHAPE_CLASSES = [
  'pattern-h',
  'pattern-v',
  'pattern-d1',
  'pattern-d2',
  'pattern-cross',
  'pattern-check',
  'pattern-grid',
  'pattern-ring',
] as const;

const WEIGHT_CLASSES = ['pattern-thin', 'pattern-thick'] as const;

const CLOSE_PAIRS: readonly (readonly [number, number])[] = [
  // Paste the 40 [i, j] pairs from Task 1 `node scripts/colour-pairs.ts`
];

it('defines 16 unique pattern strings of one shape and one weight', () => {
  expect(REGION_PATTERN).toHaveLength(16);
  expect(new Set(REGION_PATTERN).size).toBe(16);
  for (const entry of REGION_PATTERN) {
    const parts = entry.split(' ');
    expect(parts).toHaveLength(2);
    expect(SHAPE_CLASSES).toContain(parts[0]);
    expect(WEIGHT_CLASSES).toContain(parts[1]);
  }
});

it('declares an @utility rule in src/index.css for every pattern class', () => {
  const css = readFileSync(resolve(process.cwd(), 'src/index.css'), 'utf8');
  for (const cls of [...SHAPE_CLASSES, ...WEIGHT_CLASSES]) {
    expect(css).toContain(`@utility ${cls} {`);
  }
});

it('assigns different shapes to every close colour pair', () => {
  for (const [a, b] of CLOSE_PAIRS) {
    const shapeA = REGION_PATTERN[a]?.split(' ')[0];
    const shapeB = REGION_PATTERN[b]?.split(' ')[0];
    expect(shapeA, `pair (${a}, ${b})`).not.toBe(shapeB);
  }
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/components/regionStyles.test.ts`
Expected: FAIL (`REGION_PATTERN` not exported, `@utility` blocks missing).

- [ ] **Step 3: Add `@utility` blocks to `src/index.css`**

After the `@theme { ... }` block in `src/index.css`, add `@utility` blocks for `pattern-thin` (`--pw: 1px; --pc: 4px;`),
`pattern-thick` (`--pw: 2px; --pc: 6px;`), and the eight shapes (`pattern-h`, `pattern-v`, `pattern-d1`, `pattern-d2`,
`pattern-cross`, `pattern-check`, `pattern-grid`, `pattern-ring`) using `var(--color-cocoa-deep)` ink, `8px` tile,
`var(--pw)`, and `calc(var(--pc) * 2)` per the Detailed Implementation Plan gradient definitions.

- [ ] **Step 4: Export `REGION_PATTERN` in `src/components/regionStyles.ts`**

Add `export const REGION_PATTERN: readonly string[]` with 16 static literal strings matching the Decision 3 table:

- 0: `'pattern-h pattern-thin'`, 1: `'pattern-h pattern-thick'`, 2: `'pattern-v pattern-thin'`,
  3: `'pattern-d1 pattern-thin'`, 4: `'pattern-v pattern-thick'`, 5: `'pattern-d1 pattern-thick'`,
  6: `'pattern-d2 pattern-thin'`, 7: `'pattern-d2 pattern-thick'`, 8: `'pattern-cross pattern-thin'`,
  9: `'pattern-check pattern-thin'`, 10: `'pattern-cross pattern-thick'`, 11: `'pattern-grid pattern-thin'`,
  12: `'pattern-check pattern-thick'`, 13: `'pattern-ring pattern-thin'`, 14: `'pattern-grid pattern-thick'`,
  15: `'pattern-ring pattern-thick'`.

- [ ] **Step 5: Verify tests and built CSS token inclusion**

Run: `npx vitest run src/components/regionStyles.test.ts && npm run build`
Check that `dist/assets/index-*.css` contains `--color-cocoa-deep`.
Expected: PASS and `--color-cocoa-deep` present in built CSS.

- [ ] **Step 6: Run gates and commit**

Run:

```bash
npm run lint
./node_modules/.bin/tsc -b
./node_modules/.bin/prettier --check src/index.css src/components/regionStyles.ts src/components/regionStyles.test.ts
npx vitest run
```

Expected: all pass. Commit:

```bash
git add src/index.css src/components/regionStyles.ts src/components/regionStyles.test.ts
git commit -m "feat(styles): add region pattern utilities and REGION_PATTERN table"
```

### Task 3: `colourblindPatterns` setting and storage

**Files:**

- Modify: `src/game/settings.ts:3-18`
- Modify: `src/storage/settingsStorage.ts:19-43`
- Modify: `src/storage/storage.test.ts:61-109`
- Modify: `src/game/core.test.ts:146-156`

**Interfaces:**

- Produces: `Settings.colourblindPatterns: boolean` and `DEFAULT_SETTINGS.colourblindPatterns = true` in
  `src/game/settings.ts`; fallback boolean parsing in `parseSettings` in `src/storage/settingsStorage.ts` (keeping
  `SETTINGS_VERSION = 1`).

- [ ] **Step 1: Write failing tests in `src/storage/storage.test.ts` and `src/game/core.test.ts`**

In `src/game/core.test.ts:148-154`, add `colourblindPatterns: true` to the expected `DEFAULT_SETTINGS` object.
In `src/storage/storage.test.ts`:

- Add `colourblindPatterns: false` to `custom: Settings` (lines 63–69).
- Add `colourblindPatterns: DEFAULT_SETTINGS.colourblindPatterns` to the full-object `toEqual` (lines 101–107).
- Add tests in `describe('settingsStorage')`:

```ts
it('defaults colourblindPatterns to true when missing or invalid and round-trips false', () => {
  localStorage.setItem(
    STORAGE_KEYS.settings,
    JSON.stringify({
      v: 1,
      data: {
        placementMode: 'both',
        autoCrumbs: true,
        autoCrumbsRegion: false,
        showConflicts: true,
        showTimer: true,
      },
    }),
  );
  expect(loadSettings().colourblindPatterns).toBe(true);

  for (const bad of ['maybe', 3]) {
    localStorage.setItem(
      STORAGE_KEYS.settings,
      JSON.stringify({ v: 1, data: { colourblindPatterns: bad } }),
    );
    expect(loadSettings().colourblindPatterns).toBe(true);
  }

  saveSettings({ ...DEFAULT_SETTINGS, colourblindPatterns: false });
  expect(loadSettings().colourblindPatterns).toBe(false);
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/storage/storage.test.ts src/game/core.test.ts` and `./node_modules/.bin/tsc -b`
Expected: FAIL (`colourblindPatterns` missing on `Settings` and `DEFAULT_SETTINGS`).

- [ ] **Step 3: Add `colourblindPatterns` to `src/game/settings.ts` and `src/storage/settingsStorage.ts`**

In `src/game/settings.ts`, add `colourblindPatterns: boolean;` to `Settings` and `colourblindPatterns: true,` to
`DEFAULT_SETTINGS`. Leave `ActionSettings` unchanged.
In `src/storage/settingsStorage.ts`, add in `parseSettings`:

```ts
colourblindPatterns:
  typeof data.colourblindPatterns === 'boolean'
    ? data.colourblindPatterns
    : DEFAULT_SETTINGS.colourblindPatterns,
```

Keep `SETTINGS_VERSION = 1`.

- [ ] **Step 4: Run gates and commit**

Run:

```bash
npm run lint
./node_modules/.bin/tsc -b
./node_modules/.bin/prettier --check src/game/settings.ts src/storage/settingsStorage.ts src/storage/storage.test.ts src/game/core.test.ts
npx vitest run
```

Expected: all pass (including `src/store/settingsStore.test.ts`). Commit:

```bash
git add src/game/settings.ts src/storage/settingsStorage.ts src/storage/storage.test.ts src/game/core.test.ts
git commit -m "feat(settings): add default-on colourblindPatterns setting"
```

### Task 4: `Cell` and `Board` `patterned` prop

**Files:**

- Modify: `src/components/Cell.tsx:3,12-86`
- Modify: `src/components/Cell.test.tsx:1-120`
- Modify: `src/components/Board.tsx:25-68,333-360`
- Modify: `src/components/Board.test.tsx:25-57,352-384`

**Interfaces:**

- Consumes: `REGION_PATTERN` from `src/components/regionStyles.ts`.
- Produces: `CellProps.patterned?: boolean` (default `false`) in `src/components/Cell.tsx`; `BoardProps.patterned?:
  boolean` (default `false`) in `src/components/Board.tsx`.

- [ ] **Step 1: Write failing tests in `src/components/Cell.test.tsx` and `src/components/Board.test.tsx`**

In `src/components/Cell.test.tsx`, import `REGION_PATTERN` from `./regionStyles.ts` and add tests inside
`describe('Cell')` (asserting classes directly, not reusing `cell.querySelector('span') === null`):

- When `patterned: true` and `state` is `'empty'` or `'crumb'`, the button has both classes from `REGION_PATTERN[2]`
  (`'pattern-v'`, `'pattern-thin'`) in both `visuals: 'full'` and `visuals: 'overlay'`.
- When `patterned: true` and `state` is `'cookie'` or `'locked'`, `cell.className` does not match `/pattern-/` in either
  `full` or `overlay` mode.
- When `patterned` is `false` or omitted on `'empty'` or `'crumb'`, `cell.className` does not match `/pattern-/`.
- When `region` is out of range (e.g. `16`) and `patterned: true`, `cell.className` does not contain `'undefined'` and
  does not match `/pattern-/`.

In `src/components/Board.test.tsx`, extend `renderBoard` `overrides` with `patterned: boolean` and pass
`patterned={overrides.patterned}` to `<Board />`. Add a test:

- Render `Board` with `patterned: true`; select cells by `[data-region="0"]` and `[data-region="1"]` and assert all
  region-0 empty cells share `'pattern-h'` and `'pattern-thin'`, while region-1 empty cells have `'pattern-h'` and
  `'pattern-thick'`. With `patterned` omitted or `false`, no cell matches `/pattern-/`.

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/components/Cell.test.tsx src/components/Board.test.tsx`
Expected: FAIL (`patterned` prop does not exist / no `pattern-*` classes applied).

- [ ] **Step 3: Implement `patterned` in `src/components/Cell.tsx` and `src/components/Board.tsx`**

In `src/components/Cell.tsx`:

- Import `REGION_PATTERN` alongside `REGION_BG` from `./regionStyles.ts`.
- Add `readonly patterned?: boolean;` to `CellProps` and default `patterned = false` in `Cell`.
- Compute:

```ts
const patternClass =
  patterned && (state === 'empty' || state === 'crumb')
    ? (REGION_PATTERN[region] ?? '')
    : '';
```

- Append `${patternClass}` to the button `className`.

In `src/components/Board.tsx`:

- Add `readonly patterned?: boolean;` to `BoardProps` and default `patterned = false` in `Board`.
- Pass `patterned={patterned}` to `<Cell ... />` inside the row/column `.map()`.

- [ ] **Step 4: Run gates and commit**

Run:

```bash
npm run lint
./node_modules/.bin/tsc -b
./node_modules/.bin/prettier --check src/components/Cell.tsx src/components/Cell.test.tsx src/components/Board.tsx src/components/Board.test.tsx
npx vitest run
```

Expected: all pass. Commit:

```bash
git add src/components/Cell.tsx src/components/Cell.test.tsx src/components/Board.tsx src/components/Board.test.tsx
git commit -m "feat(board): pass patterned prop to Cell on empty and crumb states"
```

### Task 5: Wire `GameScreen` and `TutorialScreen` to `colourblindPatterns`

**Files:**

- Modify: `src/components/screens/GameScreen.tsx:195-226` (already reads `settings` at line 42)
- Modify: `src/components/screens/TutorialScreen.tsx:1-12,63-75`
- Modify: `src/components/screens/screens.test.tsx:850-945`

**Interfaces:**

- Consumes: `useSettingsStore` from `src/store/settingsStore.ts`; `BoardProps.patterned` from Task 4.

- [ ] **Step 1: Write failing tests in `src/components/screens/screens.test.tsx`**

Import `REGION_PATTERN` from `../regionStyles.ts`.

- In `describe('GameScreen')`, add an `it`: render `<GameScreen />` with default settings (`colourblindPatterns: true`)
  and `useGameStore` playing `easyGame()`; verify an empty cell (`[data-state="empty"]`) has both classes from
  `REGION_PATTERN[Number(cell.getAttribute('data-region'))]`. Update `useSettingsStore` to
  `{ ...DEFAULT_SETTINGS, colourblindPatterns: false }` inside `act()`; verify empty cells no longer match `/pattern-/`.
- In `describe('TutorialScreen')`, add an `it`: render `<TutorialScreen onExit={vi.fn()} />` with default settings;
  verify empty cells in full mode have their `REGION_PATTERN[region]` classes. Update `useSettingsStore` to
  `colourblindPatterns: false` and verify empty cells no longer match `/pattern-/`.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/components/screens/screens.test.tsx`
Expected: FAIL (screens do not pass `patterned` to `Board`).

- [ ] **Step 3: Pass `patterned` in `GameScreen.tsx` and `TutorialScreen.tsx`**

In `src/components/screens/GameScreen.tsx`: `settings` is already subscribed at line 42 (before the `if (game === null)
return null;` guard at line 120). Pass `patterned={settings.colourblindPatterns}` on `<Board ... />`.

In `src/components/screens/TutorialScreen.tsx`: import `useSettingsStore` from `'../../store/settingsStore.ts'`, read
`const colourblindPatterns = useSettingsStore((s) => s.settings.colourblindPatterns);` at the top of `TutorialScreen`,
and pass `patterned={colourblindPatterns}` on `<Board ... />`.

- [ ] **Step 4: Run gates and commit**

Run:

```bash
npm run lint
./node_modules/.bin/tsc -b
./node_modules/.bin/prettier --check src/components/screens/GameScreen.tsx src/components/screens/TutorialScreen.tsx src/components/screens/screens.test.tsx
npx vitest run
```

Expected: all pass. Commit:

```bash
git add src/components/screens/GameScreen.tsx src/components/screens/TutorialScreen.tsx src/components/screens/screens.test.tsx
git commit -m "feat(screens): connect GameScreen and TutorialScreen to colourblindPatterns"
```

### Task 6: Add `Colourblind patterns` switch to `SettingsModal`

**Files:**

- Modify: `src/components/modals/SettingsModal.tsx:20-31`
- Modify: `src/components/modals/modals.test.tsx:339-369`

**Interfaces:**

- Consumes: `Settings.colourblindPatterns` from Task 3; `TOGGLE_ITEMS` switch pattern in `SettingsModal.tsx`.

- [ ] **Step 1: Write failing test and update full-object assertions in `src/components/modals/modals.test.tsx`**

In `describe('SettingsModal')`:

- Update the two full-object `toEqual` blocks (lines 354–367) to include `colourblindPatterns: true`.
- Add a new `it`: render `<SettingsModal onClose={vi.fn()} />`, assert
  `screen.getByRole('switch', { name: /colourblind patterns/i })` has `aria-checked="true"`, click it, and assert both
  `useSettingsStore.getState().settings.colourblindPatterns === false` and
  `loadSettings().colourblindPatterns === false`.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/components/modals/modals.test.tsx`
Expected: FAIL (switch `Colourblind patterns` not found).

- [ ] **Step 3: Add `colourblindPatterns` to `SettingsModal.tsx`**

Add `'colourblindPatterns'` to `ToggleItem['key']` (lines 20–24) and `{ key: 'colourblindPatterns', label:
'Colourblind patterns' }` to the end of `TOGGLE_ITEMS` (lines 26–31).

- [ ] **Step 4: Run gates and commit**

Run:

```bash
npm run lint
./node_modules/.bin/tsc -b
./node_modules/.bin/prettier --check src/components/modals/SettingsModal.tsx src/components/modals/modals.test.tsx
npx vitest run
```

Expected: all pass. Commit:

```bash
git add src/components/modals/SettingsModal.tsx src/components/modals/modals.test.tsx
git commit -m "feat(settings): add Colourblind patterns switch to SettingsModal"
```

### Task 7: Docs, bundle gate, and manual verification

**Files:**

- Modify (only after owner confirmation of the doc edits): `docs/srs.md:136-138,152-154`,
  `docs/ui-plan.md:18-25,109-148`, `docs/plan.md:80,89-91,102-103`, `CLAUDE.md:13,129-144`

- [ ] **Step 1: Run bundle gate and check size budget**

Run: `npm run build && npm run check:bundle`
Expected: initial JS stays under `450 kB` gzip and grows by less than `1 kB` over the `100.82 kB` baseline recorded in
`CLAUDE.md`. Record the exact measured kB in `CLAUDE.md` and `docs/plan.md` if changed.

- [ ] **Step 2: Update the approved SRS and project documents**

Apply the spec's "SRS and document change list":

- `docs/srs.md`:
  - `FR-36` (lines 136–138): clarify `colourblind patterns` is an on/off setting, default on.
  - `FR-43` (lines 152–154): replace the second and third sentences with
    `"Patterns are shown when the colourblind patterns setting is on (the default)."`
- `docs/ui-plan.md`:
  - Section 3 (lines 109–148): add the 16-pattern table matching Decision 3 and the display rule (on by default;
    `empty` and `crumb` cells only).
  - Section 1 (`### Region colours`, lines 22–24): replace the legacy pattern list (`dots, stripes, checks, waves,
    zigzag, rings, crosshatch, stars, scales, plain, and six more`) and close-pair auto-show sentence with a summary
    matching Decisions 2 and 3 (16 CSS-gradient patterns from 8 shapes × 2 weights, shown when Colourblind patterns is
    on — default — see Section 3).
- `docs/plan.md`:
  - Remove FR-43 from the risk deferral text (line 80) and Phase 4 deferral list (lines 102–103), and mark Phase 5c
    (colourblind patterns) complete in Section 6 (lines 89–91).
- `CLAUDE.md`:
  - Status line (line 13): include Slice 5c colourblind patterns as complete, leaving sound and themes deferred.
  - Coverage/deferrals (lines 129–144): update `initial JS` size if changed, remove `FR-43 patterns still deferred`,
    `colourblind patterns (FR-43)`, and `region pattern marks`, and note that region pattern ink is `cocoa-deep`.

- [ ] **Step 3: Perform manual verification checklist**

Check every manual item in the spec Verification Plan:

1. Overlay view at `360px` viewport on 5x5, 10x10, and 16x16: verify patterns are visible over dough, close pairs (`4`
   and `7`, `6` and `11`, `0` and `5`, `8` and `13`, `2` and `10`) differ by shape, cookie and lock show no pattern
   lines, crumb/hint/conflict/focus remain readable, and 16x16 shows no visible jank.
2. Colour-vision deficiency devtools emulation: verify `4`/`7` and `6`/`11` are distinguishable by pattern when On and
   merge when Off.
3. Setting persistence: switch defaults On, turning Off clears patterns, survives reload.
4. Full (`?flat=1`) and tutorial views: show the same patterns when On.
5. Forced-colours emulation: board remains playable via cell labels and borders.

- [ ] **Step 4: Run all automated gates and commit docs**

Run:

```bash
npm run lint
./node_modules/.bin/tsc -b
./node_modules/.bin/prettier --check .
npx vitest run
npx markdownlint-cli2 docs/srs.md docs/ui-plan.md docs/plan.md CLAUDE.md docs/designs/phase-5c-colourblind-patterns.md docs/superpowers/plans/2026-12-02-colourblind-patterns.md
```

Expected: all pass. Commit:

```bash
git add docs/srs.md docs/ui-plan.md docs/plan.md CLAUDE.md
git commit -m "docs: record Phase 5c colourblind patterns in SRS, UI plan, plan, and CLAUDE.md"
```
