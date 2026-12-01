import { Color3 } from '@babylonjs/core/Maths/math.color';
import { createSignal, Show } from 'solid-js';
import { mountUi } from '@/ui/mount_ui';
import type { BattleStage } from '@/screens/battle/battle_stage';
import { createEffects } from '@/screens/battle/effects';
import { createKeyboardControls } from '@/screens/battle/keyboard_controls';
import type { ScreenContext } from '@/engine/screen';
import { createUnitViews, headingOf } from '@/render/unit_views';
import { FLY_HEIGHT } from '@/rulebook/rules';
import { BATTLES, type BattleId } from '@/rulebook/battles';
import { definitionOf, type SimEvent, type Unit } from '@/sim/entities';
import { createGame } from '@/sim/game';
import type { Card } from '@/sim/progression';
import { BattleHud } from '@/screens/battle/battle_hud';
import { createBattleStatus } from '@/screens/battle/battle_status';
import { CardPicker } from '@/screens/battle/card_picker';
import { GameOver, type BattleResult } from '@/screens/battle/game_over';
import { highScore, setHighScore } from '@/screens/battle/high_score';
import { PauseMenu } from '@/screens/battle/pause_menu';

const SQUAD_HEADING = headingOf(0, 1);
const ENEMY_HEADING = headingOf(0, -1);
const ENEMY_FLASH = Color3.White();
const SQUAD_FLASH = new Color3(1, 0.25, 0.2);

export interface BattleScreenOptions {
    battle: BattleId;
    onRestart: () => void;
    onExit: () => void;
}

export function createBattleScreen(
    { scene, ui, sfx, unitPool }: ScreenContext,
    stage: BattleStage,
    { battle, onRestart, onExit }: BattleScreenOptions,
) {
    const { battlefield, markers, gates, shadows, particles, numbers, containers } = stage;
    stage.enter();
    const views = createUnitViews<Unit>(unitPool, shadows);
    const effects = createEffects({ particles, numbers, sfx, shake: battlefield.shake, squadX: () => game.squadX });
    const game = createGame({ seed: Date.now(), battle: BATTLES[battle], onEvent });
    const { status, sync: syncStatus } = createBattleStatus(game);
    const [choice, setChoice] = createSignal<Card[]>();
    const [result, setResult] = createSignal<BattleResult>();
    const [pauseOpen, setPauseOpen] = createSignal(false);
    const keyboard = createKeyboardControls(togglePause);

    const unmount = mountUi(ui, () => (
        <>
            <BattleHud status={status} />
            <Show when={choice()}>{(cards) => <CardPicker cards={cards()} onChoose={game.choose} />}</Show>
            <Show when={pauseOpen()}>
                <PauseMenu onResume={() => setPaused(false)} onRestart={onRestart} onExit={onExit} />
            </Show>
            <Show when={result()}>
                {(finalResult) => <GameOver result={finalResult()} onRestart={onRestart} onExit={onExit} />}
            </Show>
        </>
    ));

    function setPaused(paused: boolean) {
        setPauseOpen(paused);
        game.suspend(paused);
    }

    function togglePause() {
        if (result() || choice()) {
            return;
        }

        setPaused(!pauseOpen());
    }

    function finish() {
        const { score } = game;
        const previousHighScore = highScore();
        const isNewHighScore = score > previousHighScore;
        if (isNewHighScore) {
            setHighScore(score);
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
            case 'spawned': {
                const { unit } = event;
                const squad = unit.kind === 'squad';
                const { model, scale } = definitionOf(unit);
                views.add(unit, containers.get(model)!, {
                    scale,
                    flyHeight: unit.stats.flying ? FLY_HEIGHT : 0,
                    heading: squad ? SQUAD_HEADING : ENEMY_HEADING,
                    lockHeading: squad,
                    marching: squad,
                });
                break;
            }
            case 'attacked':
                views.attack(event.unit, event.target.x, event.target.z, event.swing);
                break;
            case 'died':
                views.die(event.unit);
                break;
            case 'hit':
                views.flash(event.unit, event.unit.kind === 'squad' ? SQUAD_FLASH : ENEMY_FLASH);
                break;
            case 'fired':
            case 'collected':
            case 'leveled':
            case 'gated':
            case 'defeated':
                break;
        }
    }

    function tick(deltaTime: number) {
        game.steer(keyboard.direction);
        game.tick(deltaTime);
        setChoice(game.over ? undefined : game.progression.choice);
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
        gates.sync(game, paused ? 1 : alpha);
        effects.sync(elapsed);
    }

    function dispose() {
        unmount();
        keyboard.dispose();
        views.dispose();
        stage.park();
        scene.animationsEnabled = true;
    }

    return { tick, render, dispose };
}
