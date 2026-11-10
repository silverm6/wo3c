# War of the Three Crowns

Top-down browser shooter built with Babylon.js, TypeScript and Vite.

## Setup

```bash
pnpm install
pnpm models     # optimize assets/units/*.glb -> public/units/ (run again after changing models)
pnpm dev        # http://localhost:5173
```

## How it fits together

- A **screen** is `{ tick, render, dispose }`. `main.ts` keeps one active screen; `setScreen` disposes the old one.
- The loop runs `tick` at a fixed 30 Hz and `render` every frame with `alpha` (0-1) for smoothing between ticks.
- `sim/` never imports Babylon. It updates numbers; `render/` reads them.
- Units live in the sim as array indices. `render/unit_views.ts` keeps one model per sim index.
