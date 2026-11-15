import type { AssetContainer } from '@babylonjs/core/assetContainer';
import { createSignal, Show } from 'solid-js';
import { mountUi } from '@/ui/mount_ui';
import { createBattlefield } from '@/screens/battle/battlefield';
import { createKeyboardControls } from '@/screens/battle/keyboard_controls';
import { createMarkers } from '@/screens/battle/markers';
import type { ScreenContext } from '@/engine/screen';
import { createUnitViews, headingOf } from '@/render/unit_views';
import { ENEMIES } from '@/rulebook/enemies';
import type { ModelId } from '@/rulebook/models';
import { FLY_HEIGHT } from '@/rulebook/rules';
import { SQUAD_UNITS, STARTING_UNIT } from '@/rulebook/squad';
import { modelOf, type SimEvent, type Unit } from '@/sim/entities';
import { createGame } from '@/sim/game';
import type { Card } from '@/sim/progression';
import { BattleHud } from '@/screens/battle/battle_hud';
import { createBattleStatus } from '@/screens/battle/battle_status';
import { CardPicker } from '@/screens/battle/card_picker';
import { GameOver, type BattleResult } from '@/screens/battle/game_over';
import { loadHighScore, saveHighScore } from '@/screens/battle/high_score';

const SQUAD_HEADING = headingOf(0, 1);
const ENEMY_HEADING = headingOf(0, -1);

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
    const game = createGame({ seed: Date.now(), startingUnit: STARTING_UNIT, onEvent });
    const { status, sync: syncStatus } = createBattleStatus(game);
    const [choice, setChoice] = createSignal<Card[]>();
    const [result, setResult] = createSignal<BattleResult>();
    const keyboard = createKeyboardControls();

    const unmount = mountUi(ui, () => (
        <>
            <BattleHud status={status} />
            <Show when={choice()}>
                {(cards) => (
                    <CardPicker
                        cards={cards()}
                        charges={status.charges}
                        onChoose={game.choose}
                        onReroll={game.reroll}
                        onSkip={game.skip}
                        onBanish={game.banish}
                    />
                )}
            </Show>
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
