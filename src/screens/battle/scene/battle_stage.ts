import { Color3 } from '@babylonjs/core/Maths/math.color';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import '@babylonjs/core/Rendering/outlineRenderer';
import type { AssetContainer } from '@babylonjs/core/assetContainer';
import type { Scene } from '@babylonjs/core/scene';
import type { ScreenContext } from '../../../engine/screen';
import { createBlobShadows } from '../../../render/blob_shadows';
import { createLightningArcs } from '../../../render/lightning_arcs';
import { createDamageNumbers } from '../../../render/damage_numbers';
import { createParticles } from '../../../render/particles';
import type { ModelId } from '../../../rulebook/models';
import { UNIT_MODELS } from '../../../rulebook/roster';
import { CAMERA_PITCH, createBattlefield } from './battlefield';
import { createReinforcementViews } from './reinforcement_views';
import { createControlHint } from './control_hint';
import { preloadIcons } from '../icons';
import { createBattleOverlays } from './markers';
import { WILDLIFE_MODELS } from './wildlife';
import type { LoadPhase } from '../../../components/loading_screen';

export type BattleStage = Awaited<ReturnType<typeof createBattleStage>>;
export type ModelContainers = { [Id in ModelId]?: AssetContainer };

export async function createBattleStage(
    { scene, loadUnit, unitPool }: ScreenContext,
    onLoadPhase: (phase: LoadPhase) => void,
) {
    const warmupY = 1;
    const warmupZ = 6;
    const prebuiltViewsPerModel = 8;
    const warmupColor = Color3.White();
    const stageModels = [...UNIT_MODELS, ...WILDLIFE_MODELS];

    const loadingModels = stageModels.map(loadUnit);
    const loadingIcons = preloadIcons();
    const loadedModels = await Promise.all(loadingModels);
    await loadingIcons;

    const modelContainers: ModelContainers = {};
    stageModels.forEach((model, index) => {
        modelContainers[model] = loadedModels[index];
    });

    const root = new TransformNode('battle', scene);
    const battlefield = await createBattlefield(root);
    const overlays = createBattleOverlays(root);
    const reinforcementViews = createReinforcementViews(root);
    const controlHint = createControlHint(root);
    const blobShadows = createBlobShadows(root);
    const particles = createParticles(root, CAMERA_PITCH);
    const damageNumbers = createDamageNumbers(root, CAMERA_PITCH);
    const lightningArcs = createLightningArcs(root);

    onLoadPhase('animations');
    await waitForPaint();
    unitPool.prebuildViews(loadedModels, prebuiltViewsPerModel);
    const releaseWarmUpViews = unitPool.warmUp(loadedModels, warmupZ, warmupColor);
    onLoadPhase('shaders');
    await waitForPaint();

    overlays.warmUp(warmupY, warmupZ);
    reinforcementViews.warmUp(warmupZ);
    controlHint.warmUp(warmupZ);

    blobShadows.add(0, 0, warmupZ, 1, 0, 1);
    blobShadows.flush();

    particles.update(0);
    particles.drawGlow(0, warmupY, warmupZ, 1, warmupColor);
    particles.flush();

    damageNumbers.add(0, warmupY, warmupZ, 1_234_567_890, { size: 1, lifetime: 1, color: warmupColor });
    damageNumbers.update(0.5);

    lightningArcs.warmUp(warmupY, warmupZ);
    battlefield.update(0);

    await scene.whenReadyAsync();
    renderWarmUpFrames(scene);
    releaseWarmUpViews();
    hide();

    function show(seed: number) {
        battlefield.generate(seed);
        root.setEnabled(true);
        battlefield.activate();
    }

    function hide() {
        root.setEnabled(false);
        particles.clear();
        damageNumbers.clear();
        lightningArcs.clear();
    }

    return {
        modelContainers,
        battlefield,
        overlays,
        reinforcementViews,
        controlHint,
        blobShadows,
        particles,
        damageNumbers,
        lightningArcs,
        show,
        hide,
    };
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
