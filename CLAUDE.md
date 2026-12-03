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
- Don't use `Record`. Write the keys out: `{ [Key in EnemyId]: SoundId }`, `{ [Key in UnitPerk]?: string }` instead of `Partial<Record<…>>`, and `{ [key: string]: Sound }` for string keys.
- No inline-built values. Don't create an object, array or collection inside another call's arguments or spread: no `new X()`, `createX()`, `.map()`/`.filter()`/`.slice()`, `[...x]` or `Array.from()` passed straight into a call, and no method called straight off one (`new ResizeObserver(f).observe(el)`). Give it a named `const` first and pass the name: `const gain = new GainNode(context, { gain: volume }); source.connect(gain)`, not `source.connect(new GainNode(…))`. Object and array literals, arrow callbacks and plain scalar math stay inline.
- Build Web Audio nodes with their constructors and an options object (`new AudioBufferSourceNode(context, { buffer, playbackRate })`), not `context.createX()` and then assigning fields.

## Plan

The game is an endless top-down horde shooter. `PLAN.md` has the full design and the build plan with the status of each
step. Update the statuses there when a step moves.

## Dev server

The user runs `pnpm dev` on port 5173. For the browser pane start the `claude` config in `.claude/launch.json`
(port 5174, `--mode claude`), never `dev`: its own Vite cache (`node_modules/.vite-claude`) keeps its dependency
re-bundling from forcing reloads on the user's page.
