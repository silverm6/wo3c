import type { Engine } from '@babylonjs/core/Engines/engine';
import { createSignal } from 'solid-js';

const INTERVAL = 0.5;

export function createFpsCounter(engine: Engine) {
    const [fps, setFps] = createSignal<number>();
    let timer = 0;

    function update(deltaTime: number) {
        timer += deltaTime;
        if (timer < INTERVAL) {
            return;
        }
        timer = 0;
        setFps(Math.round(engine.getFps()));
    }

    return { fps, update };
}
