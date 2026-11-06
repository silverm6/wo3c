# Project rules

- Don't write return type annotations that TypeScript infers and that are obvious from the body (`: void`, `: string`, `: number`, returning a local variable). Add one only when inference is wrong or too wide.
- TODO: run `pnpm perf` (Firefox fps test, opens a window) after changes that could affect performance: rendering, scene content, unit counts, animations, shaders, CSS effects or overlays on the canvas, the game loop. Don't run it for anything else.
