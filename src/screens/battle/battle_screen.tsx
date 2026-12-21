import { createSignal, Show } from 'solid-js';
import { mountUi } from '../../components/mount_ui';
import type { BattleStage } from './scene/battle_stage';
import { createEventEffects } from './scene/event_effects';
import { createKeyboardControls } from './keyboard_controls';
import type { ScreenContext } from '../../engine/screen';
import { createUnitViews } from '../../render/unit_views';
import type { Unit } from '../../sim/entities';
import { createGame } from '../../sim/game';
import type { Card } from '../../sim/progression';
import { localStorageSignal } from '../../util/local_storage_signal';
import { BattleHud } from './components/battle_hud';
import { createBattleStatus } from './battle_status';
import { CardPicker } from './components/card_picker';
import { GameOver, type BattleResult } from './components/game_over';
import { PauseMenu } from './components/pause_menu';
import { createTimeOfDay } from './scene/time_of_day';
import { createWildlife } from './scene/wildlife';

interface BattleScreenOptions {
    onRestart: () => void;
    onExit: () => void;
}

export function createBattleScreen(
    { scene, uiRoot, sfx, unitCrowd }: ScreenContext,
    stage: BattleStage,
    { onRestart, onExit }: BattleScreenOptions,
) {
    const {
        battlefield,
        overlays,
        reinforcementViews,
        controlHint,
        blobShadows,
        particles,
        damageNumbers,
        lightningArcs,
        modelContainers,
    } = stage;
    const seed = Date.now();
    stage.show(seed);

    const unitViews = createUnitViews<Unit>(unitCrowd, blobShadows);
    const wildlife = createWildlife(unitCrowd, blobShadows, modelContainers, battlefield.groundHeightAt);
    const eventEffects = createEventEffects({
        particles,
        damageNumbers,
        lightningArcs,
        unitViews,
        modelContainers,
        sfx,
        shake: battlefield.shake,
        squadX: () => game.squadX,
    });

    const game = createGame({ seed, onEvent: eventEffects.onEvent });
    const { status, refresh: refreshStatus } = createBattleStatus(game);
    const timeOfDay = createTimeOfDay();
    const [highScore, setHighScore] = localStorageSignal('three-crowns.high-score', 0);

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

    function togglePause() {
        if (result() !== undefined || offeredCards() !== undefined) {
            return;
        }

        const open = pauseOpen();
        setPaused(!open);
    }

    function setPaused(paused: boolean) {
        setPauseOpen(paused);
        game.setPausedByPlayer(paused);
    }

    function tick(secondsSinceLastUpdate: number) {
        game.steer(keyboard.direction);
        game.tick(secondsSinceLastUpdate);
        if (!game.paused) {
            wildlife.tick(secondsSinceLastUpdate);
        }

        setOfferedCards(game.defeated ? undefined : game.progression.offeredCards);
        refreshStatus();
        if (game.defeated && result() === undefined) {
            endBattle();
        }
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

    function render(interpolation: number, secondsSinceLastUpdate: number) {
        const { paused } = game;
        scene.animationsEnabled = !paused;
        const frameTime = paused ? 0 : secondsSinceLastUpdate;
        const shownInterpolation = paused ? 1 : interpolation;
        battlefield.update(frameTime);

        const daylight = timeOfDay.daylightAt(game.time);
        battlefield.setDaylight(daylight);
        blobShadows.followSun(daylight);

        blobShadows.clear();
        unitCrowd.beginFrame();
        unitViews.update(shownInterpolation, frameTime);
        wildlife.update(shownInterpolation, frameTime);
        unitCrowd.endFrame();
        blobShadows.flush();

        overlays.draw(game, shownInterpolation);
        reinforcementViews.draw(game, shownInterpolation);
        controlHint.draw(game.time);
        eventEffects.update(frameTime);
    }

    function dispose() {
        unmount();
        keyboard.dispose();
        unitViews.dispose();
        wildlife.dispose();
        stage.hide();
        scene.animationsEnabled = true;
    }

    return { tick, render, dispose };
}
