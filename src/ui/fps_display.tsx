import './fps_display.css';
import type { Accessor } from 'solid-js';
import { render } from 'solid-js/web';

interface FpsDisplayProps {
    fps: Accessor<number | undefined>;
}

function FpsDisplay(props: FpsDisplayProps) {
    return <div class="hud-fps">{props.fps() ?? '--'} fps</div>;
}

export function mountFpsDisplay(root: HTMLElement, props: FpsDisplayProps) {
    return render(() => <FpsDisplay fps={props.fps} />, root);
}
