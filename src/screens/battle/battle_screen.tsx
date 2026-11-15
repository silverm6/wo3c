import type { AssetContainer } from '@babylonjs/core/assetContainer';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { createSignal, Show } from 'solid-js';
import { mountUi } from '@/ui/mount_ui';
import { createBattlefield } from '@/screens/battle/battlefield';
import { createEffects } from '@/screens/battle/effects';
import { createKeyboardControls } from '@/screens/battle/keyboard_controls';
import { createMarkers } from '@/screens/battle/markers';
import type { ScreenContext } from '@/engine/screen';
import { createUnitViews, headingOf } from '@/render/unit_views';
import { ENEMIES } from '@/rulebook/enemies';
import type { ModelId } from '@/rulebook/models';
import { FLY_HEIGHT } from '@/rulebook/rules';
import { SQUAD_UNITS, STARTING_UNIT } from '@/rulebook/squad';
import { definitionOf, type SimEvent, type Unit } from '@/sim/entities';
import { createGame } from '@/sim/game';
import type { Card } from '@/sim/progression';
import { BattleHud } from '@/screens/battle/battle_hud';
import { createBattleStatus } from '@/screens/battle/battle_status';
import { CardPicker } from '@/screens/battle/card_picker';
import { GameOver, type BattleResult } from '@/screens/battle/game_over';
import { loadHighScore, saveHighScore } from '@/screens/battle/high_score';

const SQUAD_HEADING = headingOf(0, 1);
const ENEMY_HEADING = headingOf(0, -1);
const ENEMY_FLASH = Color3.White();
const SQUAD_FLASH = new Color3(1, 0.25, 0.2);

export interface BattleScreenOptions {
    onRestart: () => void;
    onExit: () => void;
}

export async function loadBattleScreen(context: ScreenContext, options: BattleScreenOptions) {
    const models = new Set([...Object.values(SQUAD_UNITS), ...Object.values(ENEMIES)].map(({ model }) => model));
    const containers = new Map(
        await Promise.all([...models].map(async (id) => [id, await context.loadUnit(id)] as const)),
    );

    return () => createBattleScreen(context, options, containers);
}

function createBattleScreen(
    { scene, ui }: ScreenContext,
    { onRestart, onExit }: BattleScreenOptions,
    containers: Map<ModelId, AssetContainer>,
) {
    const battlefield = createBattlefield(scene);
    const views = createUnitViews<Unit>(scene);
    const markers = createMarkers(scene);
    const effects = createEffects(scene, { shake: battlefield.shake, squadX: () => game.squadX });
    const game = createGame({ seed: Date.now(), startingUnit: STARTING_UNIT, onEvent });
    const { status, sync: syncStatus } = createBattleStatus(game);
    const [choice, setChoice] = createSignal<Card[]>();
    const [result, setResult] = createSignal<BattleResult>();
    const keyboard = createKeyboardControls();

    const unmount = mountUi(ui, () => (
        <>
            <BattleHud status={status} />
            <Show when={choice()}>{(cards) => <CardPicker cards={cards()} onChoose={game.choose} />}</Show>
            <Show when={result()}>
                {(finalResult) => <GameOver result={finalResult()} onRestart={onRestart} onExit={onExit} />}
            </Show>
        </>
    ));

    function finish() {
        const { score } = game;
        const previousHighScore = loadHighScore();
        const isNewHighScore = score > previousHighScore;
        if (isNewHighScore) {
            saveHighScore(score);
        }

        setResult({
            score,
            highScore: Math.max(score, previousHighScore),
            isNewHighScore,
            seconds: Math.floor(game.time),
            kills: game.kills,
            level: game.progression.level,
        });
    }

    function onEvent(event: SimEvent) {
        effects.onEvent(event);
        switch (event.kind) {
            case 'spawned':
            case 'respawned': {
                const { unit } = event;
                const squad = unit.kind === 'squad';
                const { model, scale } = definitionOf(unit);
                views.add(unit, containers.get(model)!, {
                    scale,
                    flyHeight: unit.stats.flying ? FLY_HEIGHT : 0,
                    heading: squad ? SQUAD_HEADING : ENEMY_HEADING,
                    lockHeading: squad,
                });
                break;
            }
            case 'attacked':
                views.attack(event.unit, event.target.x, event.target.z, event.swing);
                break;
            case 'died':
                views.die(event.unit);
                break;
            case 'removed':
                views.remove(event.unit);
                break;
            case 'hit':
                views.flash(event.unit, event.unit.kind === 'squad' ? SQUAD_FLASH : ENEMY_FLASH);
                break;
            case 'collected':
            case 'leveled':
            case 'leaked':
                break;
        }
    }

    function tick(deltaTime: number) {
        game.steer(keyboard.direction);
        game.tick(deltaTime);
        setChoice(game.progression.choice);
        syncStatus();
        if (game.over && !result()) {
            finish();
        }
    }

    function render(alpha: number, deltaTime: number) {
        const { paused } = game;
        scene.animationsEnabled = !paused;
        const elapsed = paused ? 0 : deltaTime;
        battlefield.sync(elapsed);
        views.sync(paused ? 1 : alpha, elapsed);
        markers.sync(game, paused ? 1 : alpha);
        effects.sync(elapsed);
    }

    function dispose() {
        unmount();
        keyboard.dispose();
        effects.dispose();
        markers.dispose();
        views.dispose();
        battlefield.dispose();
        scene.animationsEnabled = true;
    }

    return { tick, render, dispose };
}
