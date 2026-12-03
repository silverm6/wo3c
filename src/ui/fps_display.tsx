import './fps_display.css';
import { createSignal } from 'solid-js';
import { render } from 'solid-js/web';

const UPDATE_INTERVAL_SECONDS = 0.5;

export function mountFpsDisplay(root: HTMLElement) {
    const [fps, setFps] = createSignal<number>();
    let elapsed = 0;
    let frames = 0;

    render(() => <div class="hud-fps">{fps() ?? '--'} fps</div>, root);

    return (deltaTime: number) => {
        elapsed += deltaTime;
        frames++;
        if (elapsed >= UPDATE_INTERVAL_SECONDS) {
            setFps(Math.round(frames / elapsed));
            elapsed = 0;
            frames = 0;
        }
    };
}
