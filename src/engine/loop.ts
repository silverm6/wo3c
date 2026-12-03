import type { Engine } from '@babylonjs/core/Engines/engine';

export interface LoopHandlers {
    tick(deltaTime: number): void;
    render(interpolation: number, frameDeltaTime: number): void;
}

export const SIM_STEPS_PER_SECOND = 30;
export const SIM_STEP_SECONDS = 1 / SIM_STEPS_PER_SECOND;
const MAX_TICKS_PER_FRAME = 5;
const MAX_FPS = 60;
const FRAME_MS = 1000 / MAX_FPS;
const FRAME_TOLERANCE_MS = 1;

export function startFixedStepLoop(engine: Engine, handlers: LoopHandlers) {
    let unsimulatedTime = 0;
    let fpsCapBudgetMs = 0;
    let unrenderedMs = 0;

    engine.runRenderLoop(() => {
        const deltaMs = engine.getDeltaTime();
        fpsCapBudgetMs += deltaMs;
        unrenderedMs += deltaMs;
        if (fpsCapBudgetMs < FRAME_MS - FRAME_TOLERANCE_MS) {
            return;
        }

        fpsCapBudgetMs = Math.min(FRAME_MS, Math.max(0, fpsCapBudgetMs - FRAME_MS));
        const frameDeltaTime = Math.min(unrenderedMs / 1000, 0.25);
        unrenderedMs = 0;
        unsimulatedTime += frameDeltaTime;

        let ticks = 0;
        while (unsimulatedTime >= SIM_STEP_SECONDS && ticks < MAX_TICKS_PER_FRAME) {
            handlers.tick(SIM_STEP_SECONDS);
            unsimulatedTime -= SIM_STEP_SECONDS;
            ticks++;
        }

        if (unsimulatedTime >= SIM_STEP_SECONDS) {
            unsimulatedTime = 0;
        }

        handlers.render(unsimulatedTime / SIM_STEP_SECONDS, frameDeltaTime);
    });
}
