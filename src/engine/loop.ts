import type { Engine } from '@babylonjs/core/Engines/engine';

export interface LoopHandlers {
    tick(deltaTime: number): void;
    render(alpha: number, frameDeltaTime: number): void;
}

export const SIM_HZ = 30;
export const SIM_DT = 1 / SIM_HZ;
const MAX_TICKS_PER_FRAME = 5;

export function startLoop(engine: Engine, handlers: LoopHandlers) {
    let accumulator = 0;

    engine.runRenderLoop(() => {
        const frameDeltaTime = Math.min(engine.getDeltaTime() / 1000, 0.25);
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
