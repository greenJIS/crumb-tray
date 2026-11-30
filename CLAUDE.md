# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Crumb Tray – Cozy 3D Puzzle

A web remake of the "Petdoku" logic puzzle (entry 154 in `../offline-games-index.md`, Offline Games 3.16.1), with a
cookie in place of the cat and a cozy 3D look. Static web app, no backend, no accounts.

**Status:** scaffold only. Tooling works (build, lint, Prettier, one smoke test). No game code and no design documents
yet. The documents come first, then the code.

## Process: AI-DLC

This project follows the AI-DLC method. Write the documents in `docs/` and get them approved before implementing:
`plan.md` (reasoning and research), `srs.md` (requirements with ids), `ui-plan.md` (screens and UI rules), plus any
others the work needs. The SRS wins if documents disagree. `docs/` is tracked in git here, unlike the sibling games.

## Environment

- Node 24, pinned in `.nvmrc`. Package manager: npm.
- Stack: React, TypeScript (`strict`, no `any`), Vite, Tailwind CSS v4, three.js with `@react-three/fiber` and
  `@react-three/drei`, Zustand, Vitest, ESLint, Prettier.
- Static files only. `vite.config.ts` reads `VITE_BASE` for sub-path hosting such as GitHub Pages.

## Commands

```bash
npm run dev       # dev server
npm run build     # tsc -b && vite build
npm run preview   # preview the production build
npm run lint      # eslint (includes better-tailwindcss canonical class rules)
npm run format    # prettier --write .
npm test          # vitest (watch mode)
npx vitest run    # single test run
```

## Conventions

- Tailwind utilities only. Tokens live in the `@theme {}` block of `src/index.css`. No `tailwind.config.ts`.
- Commits follow `type(scope): summary`. Husky `commit-msg` runs commitlint. Run lint, `prettier --check` and the tests
  yourself before committing. Never use `--no-verify`.
- Protected branches: `main`, `master`, `dev`, `develop`. Work on a feature branch and open a PR. Commit only when asked.
- Markdown follows strict markdownlint with lines up to 120 characters (`.markdownlint-cli2.jsonc`).

## IP and assets

The design is inspired by an existing game's rules only. Use own name, art, mascot, palette, sounds and levels. Never
copy assets, code or levels from the original bundle, and do not commit screenshots of it. Third-party assets must be
open source or CC0/CC-BY, recorded with source and license in `ASSETS.md`.

## Reference material

- `../offline-games-index.md`: index of the unpacked Offline Games app. Petdoku is entry 154, logic in
  `JungleFrog.Games.Queens` (`dump.cs` L144775-153963). Method bodies are not available, only signatures.
- `../coodoku`, `../pointscape-3d`: sibling remakes by the same owner, used as a model for tooling, docs and structure.
