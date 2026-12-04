import { Color3 } from '@babylonjs/core/Maths/math.color';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import '@babylonjs/core/Rendering/outlineRenderer';
import type { Scene } from '@babylonjs/core/scene';
import type { ScreenContext } from '../../engine/screen';
import { createBlobShadows } from '../../render/blob_shadows';
import { createDamageNumbers } from '../../render/damage_numbers';
import { createParticles } from '../../render/particles';
import { UNIT_MODELS } from '../../rulebook/roster';
import { CAMERA_PITCH, createBattlefield } from './battlefield';
import { createGateViews } from './gate_views';
import { preloadIcons } from './icons';
import { createBattleOverlays } from './markers';
import type { LoadPhase } from '../../ui/loading_screen';
import { waitForPaint } from '../../util/wait_for_paint';

const WARMUP_Y = 1;
const WARMUP_Z = 6;
const WARMUP_FRAMES = 3;
const PREBUILT_VIEWS_PER_MODEL = 8;
const WARMUP_COLOR = Color3.White();

export async function createBattleStage(
    { scene, loadUnit, unitPool }: ScreenContext,
    onLoadPhase: (phase: LoadPhase) => void,
) {
    const loadingModels = UNIT_MODELS.map(loadUnit);
    const loadingIcons = preloadIcons();
    const loadedModels = await Promise.all(loadingModels);
    await loadingIcons;
    const entries = UNIT_MODELS.map((model, index) => [model, loadedModels[index]!] as const);
    const modelContainers = new Map(entries);
    const root = new TransformNode('battle', scene);
    const battlefield = await createBattlefield(root);
    const overlays = createBattleOverlays(root);
    const gateViews = createGateViews(root);
    const blobShadows = createBlobShadows(root);
    const particles = createParticles(root, CAMERA_PITCH);
    const damageNumbers = createDamageNumbers(root, CAMERA_PITCH);
    onLoadPhase('animations');
    await waitForPaint();
    const releaseWarmUpViews = unitPool.warmUp(loadedModels, WARMUP_Z, WARMUP_COLOR);
    onLoadPhase('shaders');
    await waitForPaint();

    overlays.warmUp(WARMUP_Y, WARMUP_Z);
    gateViews.warmUp(WARMUP_Z);
    blobShadows.add(0, WARMUP_Z, 1, 0, 1);
    blobShadows.flush();
    particles.update(0);
    particles.drawGlow(0, WARMUP_Y, WARMUP_Z, 1, WARMUP_COLOR);
    particles.flush();
    damageNumbers.add(0, WARMUP_Y, WARMUP_Z, 1_234_567_890, { size: 1, lifetime: 1, color: WARMUP_COLOR });
    damageNumbers.update(0.5);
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
    }

    return { modelContainers, battlefield, overlays, gateViews, blobShadows, particles, damageNumbers, show, hide };
}

export type BattleStage = Awaited<ReturnType<typeof createBattleStage>>;

function renderWarmUpFrames(scene: Scene) {
    for (let frame = 0; frame < WARMUP_FRAMES; frame++) {
        scene.render();
    }
}
