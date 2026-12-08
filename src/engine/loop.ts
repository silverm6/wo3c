import type { Engine } from '@babylonjs/core/Engines/engine';
import { Clamp } from '@babylonjs/core/Maths/math.scalar.functions';

interface LoopHandlers {
    tick(secondsSinceLastUpdate: number): void;
    render(interpolation: number, frameDeltaTime: number): void;
}

const SIM_STEPS_PER_SECOND = 30;

export const SIM_STEP_SECONDS = 1 / SIM_STEPS_PER_SECOND;

// Draws up to 60 frames a second, while the game itself always moves forward in small fixed steps. Each frame runs as
// many steps as the time that passed calls for. If the game falls too far behind, it skips the missing time instead of
// trying to catch up. Drawing blends between the last two steps so movement looks smooth.
export function startFixedStepLoop(engine: Engine, handlers: LoopHandlers) {
    const maxTicksPerFrame = 5;
    const maxFps = 60;
    const frameMs = 1000 / maxFps;
    const frameToleranceMs = 1;

    let unsimulatedTime = 0;
    let fpsCapBudgetMs = 0;
    let unrenderedMs = 0;
    let clockStarted = false;

    engine.runRenderLoop(() => {
        if (!clockStarted) {
            clockStarted = true;
            return;
        }

        const deltaMs = engine.getDeltaTime();
        fpsCapBudgetMs += deltaMs;
        unrenderedMs += deltaMs;
        if (fpsCapBudgetMs < frameMs - frameToleranceMs) {
            return;
        }

        fpsCapBudgetMs = Clamp(fpsCapBudgetMs - frameMs, 0, frameMs);
        const frameDeltaTime = Math.min(unrenderedMs / 1000, 0.25);
        unrenderedMs = 0;
        unsimulatedTime += frameDeltaTime;

        let ticks = 0;
        while (unsimulatedTime >= SIM_STEP_SECONDS && ticks < maxTicksPerFrame) {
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
