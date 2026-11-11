import './hud.css';
import type { Accessor } from 'solid-js';
import { render } from 'solid-js/web';

interface HudProps {
    fps: Accessor<number | undefined>;
}

function Hud(props: HudProps) {
    return <div class="hud-fps">{props.fps() ?? '--'} fps</div>;
}

export function mountHud(root: HTMLElement, props: HudProps) {
    return render(() => <Hud fps={props.fps} />, root);
}
