import './pause_menu.css';
import { onMount } from 'solid-js';

interface PauseMenuProps {
    onResume: () => void;
    onRestart: () => void;
    onExit: () => void;
}

export function PauseMenu(props: PauseMenuProps) {
    return (
        <div class="overlay pause-menu">
            <div class="overlay-heading pause-menu-heading">Paused</div>
            <div class="overlay-actions pause-menu-actions">
                <button ref={(button) => onMount(() => button.focus())} type="button" onClick={() => props.onResume()}>
                    Resume
                </button>
                <button type="button" onClick={() => props.onRestart()}>
                    Restart
                </button>
                <button type="button" onClick={() => props.onExit()}>
                    Menu
                </button>
            </div>
            <div class="pause-menu-hint">Esc to resume</div>
        </div>
    );
}
