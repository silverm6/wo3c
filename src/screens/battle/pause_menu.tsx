import './pause_menu.css';
import { createSignal, onMount } from 'solid-js';

interface PauseMenuProps {
    onResume: () => void;
    onRestart: () => void;
    onExit: () => void;
}

export function PauseMenu(props: PauseMenuProps) {
    const [leaving, setLeaving] = createSignal(false);

    function leave(action: () => void) {
        setLeaving(true);
        action();
    }

    return (
        <div class="overlay pause-menu">
            <div class="overlay-heading pause-menu-heading">Paused</div>
            <div class="overlay-actions pause-menu-actions">
                <button
                    ref={(button) => onMount(() => button.focus())}
                    type="button"
                    disabled={leaving()}
                    onClick={() => props.onResume()}
                >
                    Resume
                </button>
                <button type="button" disabled={leaving()} onClick={() => leave(props.onRestart)}>
                    Restart
                </button>
                <button type="button" disabled={leaving()} onClick={() => leave(props.onExit)}>
                    Menu
                </button>
            </div>
            <div class="pause-menu-hint">Esc to resume</div>
        </div>
    );
}
