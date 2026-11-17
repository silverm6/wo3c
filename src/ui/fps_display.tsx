import './fps_display.css';
import type { Engine } from '@babylonjs/core/Engines/engine';
import { createSignal } from 'solid-js';
import { render } from 'solid-js/web';

const INTERVAL = 0.5;

export function mountFpsDisplay(root: HTMLElement, engine: Engine) {
    const [fps, setFps] = createSignal<number>();
    let timer = 0;

    render(() => <div class="hud-fps">{fps() ?? '--'} fps</div>, root);

    return (deltaTime: number) => {
        timer += deltaTime;
        if (timer >= INTERVAL) {
            timer = 0;
            setFps(Math.round(engine.getFps()));
        }
    };
}
