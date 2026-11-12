import '@fontsource/marcellus/400.css';
import '@fontsource/cinzel-decorative/700.css';
import './main_menu.css';
import { createSignal } from 'solid-js';
import chainRattleUrl from '../../../assets/sfx/chain_rattle.wav';

interface MainMenuProps {
    onPlay: () => void;
}

export function MainMenu(props: MainMenuProps) {
    const [leaving, setLeaving] = createSignal(false);

    function play() {
        void new Audio(chainRattleUrl).play();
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
                    <span class="menu-logo-pre">War of the</span>
                    <span class="menu-logo-main" data-text="Three Crowns">
                        <span>Three Crowns</span>
                    </span>
                </div>
                <div class="menu-divider">
                    <span />
                </div>
            </div>
            <div class="menu-actions">
                <div class="menu-button">
                    <button id="play" type="button" disabled={leaving()} onClick={play}>
                        <span class="label">Play</span>
                    </button>
                </div>
            </div>
            <div class="menu-curtain" />
        </div>
    );
}
