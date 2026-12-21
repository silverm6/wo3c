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
- GitHub Pages lets browsers reuse `index.html` for 10 minutes. `vite-plugin-pwa` adds a service worker whose only job is
  to fetch a fresh one on every visit. It caches nothing.
