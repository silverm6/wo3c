import './fps_display.css';
import { createSignal } from 'solid-js';
import { render } from 'solid-js/web';

export function mountFpsDisplay(root: HTMLElement) {
    const updateIntervalSeconds = 0.5;

    const [fps, setFps] = createSignal<number>();
    let elapsed = 0;
    let frames = 0;

    render(() => <div class="hud-fps">{fps() ?? '--'} fps</div>, root);

    return (secondsSinceLastUpdate: number) => {
        elapsed += secondsSinceLastUpdate;
        frames++;
        if (elapsed >= updateIntervalSeconds) {
            setFps(Math.round(frames / elapsed));
            elapsed = 0;
            frames = 0;
        }
    };
}
