import { Color3 } from '@babylonjs/core/Maths/math.color';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import '@babylonjs/core/Rendering/outlineRenderer';
import type { Scene } from '@babylonjs/core/scene';
import type { ScreenContext } from '../../engine/screen';
import { createBlobShadows } from '../../render/blob_shadows';
import { createBolts } from '../../render/bolts';
import { createDamageNumbers } from '../../render/damage_numbers';
import { createParticles } from '../../render/particles';
import { UNIT_MODELS } from '../../rulebook/roster';
import { CAMERA_PITCH, createBattlefield } from './battlefield';
import { createReinforcementViews } from './reinforcement_views';
import { preloadIcons } from './icons';
import { createBattleOverlays } from './markers';
import { WILDLIFE_MODELS } from './wildlife';
import type { LoadPhase } from '../../ui/loading_screen';
import { waitForPaint } from '../../util/wait_for_paint';

export type BattleStage = Awaited<ReturnType<typeof createBattleStage>>;

const WARMUP_Y = 1;
const WARMUP_Z = 6;
const WARMUP_FRAMES = 3;
const PREBUILT_VIEWS_PER_MODEL = 8;
const WARMUP_COLOR = Color3.White();
const STAGE_MODELS = [...UNIT_MODELS, ...WILDLIFE_MODELS];

export async function createBattleStage(
    { scene, loadUnit, unitPool }: ScreenContext,
    onLoadPhase: (phase: LoadPhase) => void,
) {
    const loadingModels = STAGE_MODELS.map(loadUnit);
    const loadingIcons = preloadIcons();
    const loadedModels = await Promise.all(loadingModels);
    await loadingIcons;

    const entries = STAGE_MODELS.map((model, index) => [model, loadedModels[index]!] as const);
    const modelContainers = new Map(entries);

    const root = new TransformNode('battle', scene);
    const battlefield = await createBattlefield(root);
    const overlays = createBattleOverlays(root);
    const reinforcementViews = createReinforcementViews(root);
    const blobShadows = createBlobShadows(root);
    const particles = createParticles(root, CAMERA_PITCH);
    const damageNumbers = createDamageNumbers(root, CAMERA_PITCH);
    const bolts = createBolts(root);

    onLoadPhase('animations');
    await waitForPaint();
    const releaseWarmUpViews = unitPool.warmUp(loadedModels, WARMUP_Z, WARMUP_COLOR);
    onLoadPhase('shaders');
    await waitForPaint();

    overlays.warmUp(WARMUP_Y, WARMUP_Z);
    reinforcementViews.warmUp(WARMUP_Z);

    blobShadows.add(0, 0, WARMUP_Z, 1, 0, 1);
    blobShadows.flush();

    particles.update(0);
    particles.drawGlow(0, WARMUP_Y, WARMUP_Z, 1, WARMUP_COLOR);
    particles.flush();

    damageNumbers.add(0, WARMUP_Y, WARMUP_Z, 1_234_567_890, { size: 1, lifetime: 1, color: WARMUP_COLOR });
    damageNumbers.update(0.5);

    bolts.warmUp(WARMUP_Y, WARMUP_Z);
    battlefield.update(0);

    await scene.whenReadyAsync();
    renderWarmUpFrames(scene);
    unitPool.prebuildViews(loadedModels, PREBUILT_VIEWS_PER_MODEL);
    releaseWarmUpViews();
    hide();

    function show() {
        root.setEnabled(true);
        battlefield.activate();
    }

    function hide() {
        root.setEnabled(false);
        particles.clear();
        damageNumbers.clear();
        bolts.clear();
    }

    return {
        modelContainers,
        battlefield,
        overlays,
        reinforcementViews,
        blobShadows,
        particles,
        damageNumbers,
        bolts,
        show,
        hide,
    };
}

function renderWarmUpFrames(scene: Scene) {
    for (let frame = 0; frame < WARMUP_FRAMES; frame++) {
        scene.render();
    }
}
