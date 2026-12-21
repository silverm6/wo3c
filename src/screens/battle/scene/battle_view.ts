import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Scene } from '@babylonjs/core/scene';
import type { LoadPhase } from '../../../components/loading_screen';
import { SIM_STEP_SECONDS } from '../../../engine/loop';
import type { ScreenContext } from '../../../engine/screen';
import type { ModelContainers } from '../../../render/unit_loader';
import { UNIT_MODELS } from '../../../rulebook/roster';
import type { Game } from '../../../sim/game';
import { preloadIcons } from '../icons';
import type { BattleVisual } from './battle_visual';
import { createBattlefield } from './battlefield';
import { createChests } from './chests';
import { createControlHint } from './control_hint';
import { createEventEffects } from './event_effects';
import { createHealthBars } from './health_bars';
import { createProjectiles } from './projectiles';
import { createReinforcementViews } from './reinforcement_views';
import { createTimeOfDay } from './time_of_day';
import { createUnits } from './units';
import { WILDLIFE_MODELS } from './wildlife';
import { createXpGems } from './xp_gems';

export type BattleView = Awaited<ReturnType<typeof createBattleView>>;

export async function createBattleView(
    { scene, loadUnit, unitCrowd, sfx }: ScreenContext,
    onLoadPhase: (phase: LoadPhase) => void,
) {
    const warmUpSpot = { y: 1, z: 6 };
    const battleModels = [...UNIT_MODELS, ...WILDLIFE_MODELS];

    const loadingModels = battleModels.map(loadUnit);
    const loadingIcons = preloadIcons();
    const loadedModels = await Promise.all(loadingModels);
    await loadingIcons;

    const modelContainers: ModelContainers = {};
    battleModels.forEach((model, index) => {
        modelContainers[model] = loadedModels[index];
    });

    const root = new TransformNode('battle', scene);
    const timeOfDay = createTimeOfDay();
    const battlefield = await createBattlefield(root);
    const units = createUnits(root, unitCrowd, modelContainers, battlefield.groundHeightAt);
    const healthBars = createHealthBars(root);
    const projectiles = createProjectiles(root);
    const xpGems = createXpGems(root);
    const chests = createChests(root);
    const reinforcementViews = createReinforcementViews(root);
    const controlHint = createControlHint(root);
    const eventEffects = createEventEffects(root, { units, sfx, shake: battlefield.shake });

    const visuals: BattleVisual[] = [
        battlefield,
        units,
        healthBars,
        projectiles,
        xpGems,
        chests,
        reinforcementViews,
        controlHint,
        eventEffects,
    ];

    onLoadPhase('animations');
    await waitForPaint();
    unitCrowd.prepare(loadedModels);
    onLoadPhase('shaders');
    await waitForPaint();

    for (const visual of visuals) {
        visual.warmUp(warmUpSpot);
    }
    await scene.whenReadyAsync();
    renderWarmUpFrames(scene);
    stop();

    function start(seed: number) {
        battlefield.start(seed);
        units.start();
        root.setEnabled(true);
    }

    function stop() {
        root.setEnabled(false);
        for (const visual of visuals) {
            visual.clear();
        }
    }

    function draw(game: Game, interpolation: number, secondsSinceLastUpdate: number) {
        const { paused, time } = game;
        const shownInterpolation = paused ? 1 : interpolation;
        const frame = {
            game,
            interpolation: shownInterpolation,
            secondsSinceLastUpdate: paused ? 0 : secondsSinceLastUpdate,
            renderTime: time + shownInterpolation * SIM_STEP_SECONDS,
            daylight: timeOfDay.daylightAt(time),
        };

        for (const visual of visuals) {
            visual.draw(frame);
        }
    }

    return { start, stop, tick: units.tick, draw, onEvent: eventEffects.onEvent };
}

function renderWarmUpFrames(scene: Scene) {
    const warmupFrames = 3;

    for (let frame = 0; frame < warmupFrames; frame++) {
        scene.render();
    }
}

function waitForPaint() {
    const hiddenWaitMs = 50;

    return new Promise<void>((resolve) => {
        requestAnimationFrame(() => setTimeout(resolve));
        setTimeout(resolve, hiddenWaitMs);
    });
}
