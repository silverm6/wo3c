# Project rules

## Ownership

This project is completely yours. Modify, restructure, rename, delete and refactor anything in it as the task needs,
without asking first, up to and including the whole architecture. Don't work around existing code to keep it intact:
if a file, type or rule is in the way, change it.

No band-aid changes. When a better solution exists than patching around the current design, build the better solution,
even if that means reworking code the task didn't directly touch.

## Code

- Don't write return type annotations that TypeScript infers and that are obvious from the body (`: void`, `: string`, `: number`, returning a local variable). Add one only when inference is wrong or too wide.
- Don't use `extends` to build an interface or class from another one. Spell the fields out in each type. Generic constraints (`<T extends Point>`) are fine.

## Performance test

- Run `pnpm perf` (Firefox fps test, opens a window) only when a task substantially changes per-frame cost: rendering, scene content, unit counts, animations, shaders, the game loop, or CSS effects that composite over the canvas every frame (filters, `backdrop-filter`, blend modes, animated overlays). Run it once, after the task is done and checks pass, never after each edit. Don't run it for anything else: menu or UI layout, static styling, text, sounds or other assets, tests, tooling, docs. When unsure, don't run it; say in one line that it might be worth running.

## Plan

The game is an endless top-down horde shooter. `PLAN.md` has the full design and the build plan with the status of each
step. Update the statuses there when a step moves.
