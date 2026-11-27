import type { Engine } from '@babylonjs/core/Engines/engine';

export interface LoopHandlers {
    tick(deltaTime: number): void;
    render(alpha: number, frameDeltaTime: number): void;
}

export const SIM_HZ = 30;
export const SIM_DT = 1 / SIM_HZ;
const MAX_TICKS_PER_FRAME = 5;
const MAX_FPS = 60;
const FRAME_MS = 1000 / MAX_FPS;
const FRAME_TOLERANCE_MS = 1;

export function startLoop(engine: Engine, handlers: LoopHandlers) {
    let accumulator = 0;
    let credit = 0;
    let unrenderedMs = 0;

    engine.runRenderLoop(() => {
        const deltaMs = engine.getDeltaTime();
        credit += deltaMs;
        unrenderedMs += deltaMs;
        if (credit < FRAME_MS - FRAME_TOLERANCE_MS) {
            return;
        }

        credit = Math.min(FRAME_MS, Math.max(0, credit - FRAME_MS));
        const frameDeltaTime = Math.min(unrenderedMs / 1000, 0.25);
        unrenderedMs = 0;
        accumulator += frameDeltaTime;

        let ticks = 0;
        while (accumulator >= SIM_DT && ticks < MAX_TICKS_PER_FRAME) {
            handlers.tick(SIM_DT);
            accumulator -= SIM_DT;
            ticks++;
        }

        if (accumulator >= SIM_DT) {
            accumulator = 0;
        }

        handlers.render(accumulator / SIM_DT, frameDeltaTime);
    });
}
