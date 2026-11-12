import { createSignal, Show } from 'solid-js';
import { render as renderUi } from 'solid-js/web';
import { createBattlefield } from '@/screens/battle/battlefield';
import { createKeyboardControls } from '@/screens/battle/keyboard_controls';
import { createMarkers } from '@/screens/battle/markers';
import type { ScreenContext } from '@/engine/screen';
import { createUnitViews, headingOf } from '@/render/unit_views';
import { ENEMIES } from '@/rulebook/enemies';
import { FIELD_HALF_WIDTH, FLY_HEIGHT } from '@/rulebook/rules';
import { SQUAD_UNITS, STARTING_UNIT } from '@/rulebook/squad';
import { modelOf, type SimEvent, type Unit } from '@/sim/entities';
import { createGame } from '@/sim/game';
import type { Card } from '@/sim/progression';
import { CardPicker } from '@/screens/battle/card_picker';

const SQUAD_HEADING = headingOf(0, 1);
const ENEMY_HEADING = headingOf(0, -1);

export async function createBattleScreen({ scene, ui, loadUnit }: ScreenContext, onGameOver: () => void) {
    const models = new Set([...Object.values(SQUAD_UNITS), ...Object.values(ENEMIES)].map(({ model }) => model));
    const containers = new Map(await Promise.all([...models].map(async (id) => [id, await loadUnit(id)] as const)));

    const battlefield = createBattlefield(scene);
    const views = createUnitViews<Unit>(scene);
    const markers = createMarkers(scene);
    const game = createGame({ seed: Date.now(), startingUnit: STARTING_UNIT, onEvent });
    const [choice, setChoice] = createSignal<Card[]>();
    let ended = false;
    let steering = false;

    const keyboard = createKeyboardControls();

    function steer() {
        const { direction } = keyboard;
        if (direction !== 0) {
            game.steer(direction * Math.max(0, FIELD_HALF_WIDTH - game.squadHalfWidth));
        } else if (steering) {
            game.steer(game.squadX);
        }

        steering = direction !== 0;
    }

    const unmount = renderUi(
        () => <Show when={choice()}>{(cards) => <CardPicker cards={cards()} onChoose={game.choose} />}</Show>,
        ui,
    );

    function onEvent(event: SimEvent) {
        const { unit } = event;
        switch (event.kind) {
            case 'spawned':
            case 'respawned': {
                const squad = unit.kind === 'squad';
                views.add(unit, containers.get(modelOf(unit))!, {
                    flyHeight: unit.stats.flying ? FLY_HEIGHT : 0,
                    heading: squad ? SQUAD_HEADING : ENEMY_HEADING,
                    lockHeading: squad,
                });
                break;
            }
            case 'attacked':
                views.attack(unit, event.target.x, event.target.z, unit.stats.cooldown);
                break;
            case 'died':
                views.die(unit);
                break;
            case 'removed':
                views.remove(unit);
                break;
            case 'hit':
                break;
        }
    }

    function tick(deltaTime: number) {
        steer();
        game.tick(deltaTime);
        if (game.over && !ended) {
            ended = true;
            onGameOver();
        }
    }

    function render(alpha: number, deltaTime: number) {
        const paused = game.over || game.progression.choice !== undefined;
        scene.animationsEnabled = !paused;
        setChoice(game.progression.choice);
        battlefield.fit();
        views.sync(paused ? 1 : alpha, paused ? 0 : deltaTime);
        markers.sync(game, paused ? 1 : alpha);
    }

    function dispose() {
        unmount();
        keyboard.dispose();
        markers.dispose();
        views.dispose();
        battlefield.dispose();
        scene.animationsEnabled = true;
    }

    return { tick, render, dispose };
}
