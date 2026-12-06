import '@fontsource/marcellus/400.css';
import '@fontsource/cinzel-decorative/700.css';
import './main_menu.css';
import { WarLettering } from './war_lettering';
import { createSignal } from 'solid-js';
import type { Sfx } from '../../../audio/sfx';

interface MainMenuProps {
    sfx: Sfx;
    onPlay: () => void;
}

export function MainMenu(props: MainMenuProps) {
    const [leaving, setLeaving] = createSignal(false);

    function play() {
        props.sfx.play('start');
        setLeaving(true);
    }

    function onFadeEnd(event: TransitionEvent) {
        if (leaving() && event.target === event.currentTarget) {
            props.onPlay();
        }
    }

    return (
        <div id="menu" classList={{ leaving: leaving() }} onTransitionEnd={onFadeEnd}>
            <div class="menu-title">
                <div class="menu-logo">
                    <WarLettering />
                    <span class="menu-logo-pre">of the</span>
                    <span class="menu-logo-main" data-text="Three Crowns">
                        <span>Three Crowns</span>
                    </span>
                </div>
                <div class="menu-divider">
                    <span />
                </div>
            </div>
            <div class="menu-buttons">
                <div class="menu-button">
                    <button type="button" disabled={leaving()} classList={{ chosen: leaving() }} onClick={play}>
                        <span>Play</span>
                    </button>
                </div>
            </div>
        </div>
    );
}
