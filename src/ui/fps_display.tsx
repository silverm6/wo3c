import './fps_display.css';
import { createSignal } from 'solid-js';
import { render } from 'solid-js/web';

const INTERVAL = 0.5;

export function mountFpsDisplay(root: HTMLElement) {
    const [fps, setFps] = createSignal<number>();
    let timer = 0;
    let frames = 0;

    render(() => <div class="hud-fps">{fps() ?? '--'} fps</div>, root);

    return (deltaTime: number) => {
        timer += deltaTime;
        frames++;
        if (timer >= INTERVAL) {
            setFps(Math.round(frames / timer));
            timer = 0;
            frames = 0;
        }
    };
}
