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

## Plan

The game is an endless top-down horde shooter. `PLAN.md` has the full design and the build plan with the status of each
step. Update the statuses there when a step moves.

## Dev server

The user runs `pnpm dev` on port 5173. For the browser pane start the `claude` config in `.claude/launch.json`
(port 5174, `--mode claude`), never `dev`: its own Vite cache (`node_modules/.vite-claude`) keeps its dependency
re-bundling from forcing reloads on the user's page.
