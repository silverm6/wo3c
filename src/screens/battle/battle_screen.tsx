import { Color3 } from '@babylonjs/core/Maths/math.color';
import { createSignal, Show } from 'solid-js';
import { mountUi } from '../../ui/mount_ui';
import type { BattleStage } from './battle_stage';
import { createEventEffects } from './event_effects';
import { createKeyboardControls } from './keyboard_controls';
import type { ScreenContext } from '../../engine/screen';
import { createUnitViews, headingOf } from '../../render/unit_views';
import { FLY_HEIGHT } from '../../rulebook/rules';
import { definitionOf, type SimEvent, type Unit } from '../../sim/entities';
import { createGame } from '../../sim/game';
import type { Card } from '../../sim/progression';
import { BattleHud } from './battle_hud';
import { createBattleStatus } from './battle_status';
import { CardPicker } from './card_picker';
import { GameOver, type BattleResult } from './game_over';
import { highScore, setHighScore } from './high_score';
import { PauseMenu } from './pause_menu';
import { createTimeOfDay } from './time_of_day';

const SQUAD_HEADING = headingOf(0, 1);
const ENEMY_HEADING = headingOf(0, -1);
const ENEMY_FLASH = Color3.White();
const SQUAD_FLASH = new Color3(1, 0.25, 0.2);

export interface BattleScreenOptions {
    onRestart: () => void;
    onExit: () => void;
}

export function createBattleScreen(
    { scene, uiRoot, sfx, unitPool }: ScreenContext,
    stage: BattleStage,
    { onRestart, onExit }: BattleScreenOptions,
) {
    const { battlefield, overlays, gateViews, blobShadows, particles, damageNumbers, modelContainers } = stage;
    stage.show();
    const unitViews = createUnitViews<Unit>(unitPool, blobShadows);
    const eventEffects = createEventEffects({
        particles,
        damageNumbers,
        sfx,
        shake: battlefield.shake,
        squadX: () => game.squadX,
    });
    const game = createGame({ seed: Date.now(), onEvent: handleSimEvent });
    const { status, refresh: refreshStatus } = createBattleStatus(game);
    const timeOfDay = createTimeOfDay();
    const [offeredCards, setOfferedCards] = createSignal<Card[]>();
    const [result, setResult] = createSignal<BattleResult>();
    const [pauseOpen, setPauseOpen] = createSignal(false);
    const keyboard = createKeyboardControls(togglePause);

    const unmount = mountUi(uiRoot, () => (
        <>
            <BattleHud status={status} />
            <Show when={offeredCards()}>{(cards) => <CardPicker cards={cards()} onChoose={game.chooseCard} />}</Show>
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
        game.setPausedByPlayer(paused);
    }

    function togglePause() {
        if (result() || offeredCards()) {
            return;
        }

        setPaused(!pauseOpen());
    }

    function endBattle() {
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
            survivedSeconds: Math.floor(game.time),
            kills: game.kills,
            level: game.progression.level,
        });
    }

    function handleSimEvent(event: SimEvent) {
        eventEffects.onEvent(event);
        switch (event.kind) {
            case 'spawned': {
                const { unit } = event;
                const isSquad = unit.kind === 'squad';
                const { model, modelScale } = definitionOf(unit);
                unitViews.addUnit(unit, modelContainers.get(model)!, {
                    scale: modelScale,
                    flyHeight: unit.stats.flying ? FLY_HEIGHT : 0,
                    heading: isSquad ? SQUAD_HEADING : ENEMY_HEADING,
                    lockHeading: isSquad,
                });
                break;
            }
            case 'attacked':
                unitViews.playAttack(event.attacker, event.target.x, event.target.z, event.swingTime);
                break;
            case 'died':
                unitViews.playDeath(event.unit);
                break;
            case 'hit':
                unitViews.flash(event.target, event.target.kind === 'squad' ? SQUAD_FLASH : ENEMY_FLASH);
                break;
            case 'fired':
            case 'arced':
            case 'blasted':
            case 'collected':
            case 'leveled':
            case 'passedGate':
            case 'defeated':
                break;
        }
    }

    function tick(deltaTime: number) {
        game.steer(keyboard.direction);
        game.tick(deltaTime);
        setOfferedCards(game.defeated ? undefined : game.progression.offeredCards);
        refreshStatus();
        if (game.defeated && !result()) {
            endBattle();
        }
    }

    function render(interpolation: number, deltaTime: number) {
        const { paused } = game;
        scene.animationsEnabled = !paused;
        const frameTime = paused ? 0 : deltaTime;
        battlefield.update(frameTime);
        const daylight = timeOfDay.daylightAt(game.time);
        battlefield.setDaylight(daylight);
        blobShadows.followSun(daylight);
        unitViews.update(paused ? 1 : interpolation, frameTime);
        overlays.draw(game, paused ? 1 : interpolation);
        gateViews.draw(game, paused ? 1 : interpolation);
        eventEffects.update(frameTime);
    }

    function dispose() {
        unmount();
        keyboard.dispose();
        unitViews.dispose();
        stage.hide();
        scene.animationsEnabled = true;
    }

    return { tick, render, dispose };
}
