# Project rules

## Ownership

This project is completely yours. Modify, restructure, rename, delete and refactor anything in it as the task needs,
without asking first, up to and including the whole architecture. Don't work around existing code to keep it intact:
if a file, type or rule is in the way, change it.

No band-aid changes. When a better solution exists than patching around the current design, build the better solution,
even if that means reworking code the task didn't directly touch.

## Code

- Don't write return type annotations that TypeScript infers and that are obvious from the body (`: void`, `: string`, `: number`, returning a local variable). Add one only when inference is wrong or too wide.
- Don't use `Record`. `{ [key: string]: Sound }`
- No inline-built values. Don't create an object, array or collection inside another call's arguments or spread: no `new X()`, `createX()`, `.map()`/`.filter()`/`.slice()`, `[...x]` or `Array.from()` passed straight into a call, and no method called straight off one (`new ResizeObserver(f).observe(el)`). Give it a named `const` first and pass the name: `const gain = new GainNode(context, { gain: volume }); source.connect(gain)`, not `source.connect(new GainNode(…))`. Object and array literals, arrow callbacks and plain scalar math stay inline.
- Don't pass a function call's result straight into another call. Store it in a named `const` first and pass the name: `const gain = sliderToGain(volume); master.gain.setTargetAtTime(gain, …)`, not `master.gain.setTargetAtTime(sliderToGain(volume), …)`. Plain common ones e.g (`Math.min`, `Math.max`) stays inline.
- Prefer to order each file as types and constants at the top, then the exported functions, then the module-level helper functions at the bottom.
- Write named functions as `function` declarations, never as a `const` holding an arrow or function expression.
- No truthy/falsy checks. Every condition (`if`, `while`, `?:`, `!`, `&&`, `||`, array predicates) must be a real boolean: compare explicitly, `x === undefined`, `x !== null`, `list.length > 0`, `text !== ''`, `count !== 0`. Not `if (!target)` or `if (owned)`.

## Plan

The game is an endless top-down horde shooter. `PLAN.md` has the core design notes and the build plan with the status of
each step. Update the statuses there when a step moves.

## Dev server

The user runs `pnpm dev` on port 5173. For the browser pane start the `claude` config in `.claude/launch.json`
(port 5174, `--mode claude`), never `dev`: its own Vite cache (`node_modules/.vite-claude`) keeps its dependency
re-bundling from forcing reloads on the user's page.
