# Project rules

- Don't write return type annotations that TypeScript infers and that are obvious from the body (`: void`, `: string`, `: number`, returning a local variable). Add one only when inference is wrong or too wide.
- Run `pnpm perf` (Firefox fps test, opens a window) only when a task substantially changes per-frame cost: rendering, scene content, unit counts, animations, shaders, the game loop, or CSS effects that composite over the canvas every frame (filters, `backdrop-filter`, blend modes, animated overlays). Run it once, after the task is done and checks pass, never after each edit. Don't run it for anything else: menu or UI layout, static styling, text, sounds or other assets, tests, tooling, docs. When unsure, don't run it; say in one line that it might be worth running.
