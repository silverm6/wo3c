# War of the Three Crowns

Top-down browser shooter built with Babylon.js, TypeScript and Vite.

## Setup

```bash
pnpm install
pnpm models     # optimize assets/units/*.glb -> public/units/ (run again after changing models)
pnpm dev        # http://localhost:5173
```

## How it fits together

- A **screen** is `{ tick, render, dispose }`. `main.ts` keeps one active screen. A screen loads its assets first, then the old screen is disposed and the new one is built.
- The loop runs `tick` at a fixed 30 Hz and `render` every frame with `alpha` (0-1) for smoothing between ticks.
- `sim/` never imports Babylon. It updates numbers; `render/` reads them.
- Sim units are plain objects (`sim/entities.ts`). `render/unit_views.ts` tracks how each one looks,
  `render/unit_crowd.ts` draws all units of a model together, and the sim reports
  spawns, deaths and removals through `onEvent`.
- `rulebook/` holds the tunable tables: unit and enemy stats, upgrades, difficulty and general rules.
- UI overlays (menu, HUD) are Solid components.
- Each build writes its ID to `version.json`. On start and on every return to the menu, `util/update_check.ts` compares
  it with the running build and reloads once if the page is an outdated cached copy. It never reloads during a battle.
