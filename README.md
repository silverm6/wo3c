# Unit Models game

Top-down browser shooter built with Babylon.js, TypeScript and Vite.

## Setup

```bash
pnpm install
pnpm models   # optimize assets/units/*.glb -> public/units/ (run again after changing models)
pnpm dev      # http://localhost:5173
```

`pnpm build` typechecks and writes a static site to `dist/`. `pnpm typecheck` checks types only.

## Layout

```
assets/units/       source GLB models (originals, never edited by tools) + models.md
public/units/       optimized models the game loads (generated, git-ignored)
scripts/            build tools (optimize_models.ts)
src/
  main.ts           entry point
  engine/           Babylon engine setup, fixed-timestep game loop
  assets/           model loading and caching
  data/             unit catalog (ids, factions, roles)
  sim/              game state as flat typed arrays (no Babylon imports here)
```

Rule of thumb: `sim/` never imports Babylon. It updates numbers; rendering reads them.
