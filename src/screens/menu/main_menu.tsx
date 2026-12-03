import '@fontsource/marcellus/400.css';
import '@fontsource/cinzel-decorative/700.css';
import './main_menu.css';
import { WarLettering } from './war_lettering';
import { createSignal, For } from 'solid-js';
import type { Sfx } from '../../audio/sfx';
import type { BattleId } from '../../rulebook/battles';

interface MainMenuProps {
    sfx: Sfx;
    onPlay: (battle: BattleId) => void;
}

const MENU_BATTLES: { battle: BattleId; label: string }[] = [
    { battle: 'endless', label: 'Play' },
    { battle: 'test', label: 'Test Battle' },
];

export function MainMenu(props: MainMenuProps) {
    const [chosenBattle, setChosen] = createSignal<BattleId>();

    function startBattle(battle: BattleId) {
        props.sfx.play('start');
        setChosen(battle);
    }

    function onFadeEnd(event: TransitionEvent) {
        const battle = chosenBattle();
        if (battle && event.target === event.currentTarget) {
            props.onPlay(battle);
        }
    }

    return (
        <div id="menu" classList={{ leaving: chosenBattle() !== undefined }} onTransitionEnd={onFadeEnd}>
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
                <For each={MENU_BATTLES}>
                    {(option) => (
                        <div class="menu-button">
                            <button
                                type="button"
                                disabled={chosenBattle() !== undefined}
                                classList={{ chosen: chosenBattle() === option.battle }}
                                onClick={() => startBattle(option.battle)}
                            >
                                <span>{option.label}</span>
                            </button>
                        </div>
                    )}
                </For>
            </div>
        </div>
    );
}
