import { Color3 } from '@babylonjs/core/Maths/math.color';
import '@babylonjs/core/Rendering/outlineRenderer';
import type { Scene } from '@babylonjs/core/scene';
import type { ScreenContext } from '../../engine/screen';
import { createBlobShadows } from '../../render/blob_shadows';
import { createDamageNumbers } from '../../render/damage_numbers';
import { createParticles } from '../../render/particles';
import { whenSceneReady } from '../../render/scene_ready';
import { UNIT_MODELS } from '../../rulebook/roster';
import { CAMERA_PITCH, createBattlefield } from './battlefield';
import { createGateViews } from './gate_views';
import { createMarkers } from './markers';
import type { LoadPhase } from '../../ui/loading_screen';
import { waitForPaint } from '../../util/wait_for_paint';

const WARMUP_Y = 1;
const WARMUP_Z = 6;
const WARMUP_FRAMES = 3;
const RESERVED_PER_MODEL = 8;
const WARMUP_COLOR = Color3.White();

export async function createBattleStage(
    { scene, loadUnit, unitPool }: ScreenContext,
    onPhase: (phase: LoadPhase) => void,
) {
    const loading = UNIT_MODELS.map(loadUnit);
    const loaded = await Promise.all(loading);
    const entries = UNIT_MODELS.map((model, index) => [model, loaded[index]!] as const);
    const containers = new Map(entries);
    const battlefield = createBattlefield(scene);
    const markers = createMarkers(scene);
    const gates = createGateViews(scene);
    const shadows = createBlobShadows(scene);
    const particles = createParticles(scene, CAMERA_PITCH);
    const numbers = createDamageNumbers(scene, CAMERA_PITCH);
    onPhase('animations');
    await waitForPaint();
    const releaseSamples = unitPool.warmUp(loaded, WARMUP_Z, WARMUP_COLOR);
    onPhase('shaders');
    await waitForPaint();

    markers.warmUp(WARMUP_Y, WARMUP_Z);
    gates.warmUp(WARMUP_Z);
    shadows.add(0, WARMUP_Z, 1, 0, 1);
    shadows.flush();
    particles.sync(0);
    particles.glow(0, WARMUP_Y, WARMUP_Z, 1, WARMUP_COLOR);
    particles.flush();
    numbers.add(0, WARMUP_Y, WARMUP_Z, 1_234_567_890, { size: 1, life: 1, color: WARMUP_COLOR });
    numbers.sync(0.5);
    battlefield.sync(0);

    await whenSceneReady(scene);
    renderFrames(scene);
    unitPool.reserve(loaded, RESERVED_PER_MODEL);
    releaseSamples();
    hide();

    function show() {
        battlefield.setEnabled(true);
    }

    function hide() {
        markers.clear();
        gates.clear();
        shadows.clear();
        shadows.flush();
        particles.clear();
        numbers.clear();
        battlefield.setEnabled(false);
    }

    return { containers, battlefield, markers, gates, shadows, particles, numbers, show, hide };
}

export type BattleStage = Awaited<ReturnType<typeof createBattleStage>>;

function renderFrames(scene: Scene) {
    for (let frame = 0; frame < WARMUP_FRAMES; frame++) {
        scene.render();
    }
}
