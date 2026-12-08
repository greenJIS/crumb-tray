# Crumb Tray

A cozy bakery-themed Queens logic puzzle that runs entirely in the browser. Place one cookie per row, column, and
color region with no two cookies touching—even diagonally. No backend, no accounts: puzzles generate on your device in
a Web Worker and progress stays in `localStorage`.

**Play:** [greenjis.github.io/crumb-tray](https://greenjis.github.io/crumb-tray/)

## Features

- **Five sequential tiers:** Easy (`5x5`–`6x6`), Medium (`7x7`–`8x8`), Hard (`9x9`–`10x10`), Expert (`11x11`–`12x12`),
  and Master (`13x13`–`16x16`), unlocked by solving boards in the previous tier (`1` Easy, `2` Medium, `3` Hard, `4`
  Expert). Every puzzle has a unique solution graded by human solving techniques.
- **Interactive 4x4 walkthrough:** Guided How to Play tutorial covering crumbs, cookies, and the no-touch rule.
- **Flexible input:** Tap or drag-paint crumbs, place cookies with double-tap, hold, or the Crumb/Cookie toggle, and
  navigate with full keyboard shortcuts (`Arrows`, `Home`/`End`, `Space`, `Enter`, `Backspace`/`Delete`, `M`,
  `U`/`Ctrl+Z`, `H`, `A`, `P`, `Esc`).
- **Cozy assistance:** Unlimited-feel three-heart lives per tray, undo history, technique-explained step hints (plus
  bonus hints earned every 4 clean solves), optional auto-crumbs, and optional puzzle timer (hidden by default).
- **Accessible visuals and feedback:** Colourblind tile patterns, conflict highlights, Light and Dark themes,
  `prefers-reduced-motion` support, synthesized Web Audio sound effects, and optional device vibration.

## Development

Requires Node 24 (see `.nvmrc`).

```bash
npm install
npm run dev           # dev server
npx vitest run        # run unit and component tests
npm run lint          # eslint and Tailwind class checks
npm run build         # type-check and production build (dist/)
npm run check:bundle  # verify initial JS stays under 450 kB gzip
npm run preview       # serve production build locally
```

## Hosting

Builds output pure static files in `dist/`. Set `VITE_BASE` when hosting under a sub-path such as GitHub Pages:

```bash
VITE_BASE=/crumb-tray/ npm run build
```

Relative hosting (`VITE_BASE=./`) is also supported. The workflow in `.github/workflows/deploy.yml` runs lint, tests,
bundle budget verification, and deploys `dist/` to GitHub Pages with `VITE_BASE=/${{ github.event.repository.name }}/`.

## Stack and Credits

React, TypeScript (`strict`), Vite, Tailwind CSS v4, Zustand, and Vitest. The puzzle solver, grader, generator, and
seed bank live in `src/engine/`. All graphics and audio are original to the project; see [ASSETS.md](ASSETS.md).
