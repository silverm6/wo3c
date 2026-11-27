import type { AssetContainer } from '@babylonjs/core/assetContainer';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import '@babylonjs/core/Rendering/outlineRenderer';
import type { Scene } from '@babylonjs/core/scene';
import type { ScreenContext } from '@/engine/screen';
import { createBlobShadows } from '@/render/blob_shadows';
import { createDamageNumbers } from '@/render/damage_numbers';
import { createParticles } from '@/render/particles';
import { instantiateUnit } from '@/render/unit_views';
import { ENEMIES } from '@/rulebook/enemies';
import { SQUAD_UNITS } from '@/rulebook/squad';
import { CAMERA_PITCH, createBattlefield } from '@/screens/battle/battlefield';
import { createGateViews } from '@/screens/battle/gate_views';
import { createMarkers } from '@/screens/battle/markers';

const PRIME_Y = 1;
const PRIME_Z = 6;
const PRIME_FRAMES = 3;
const RESERVED_PER_MODEL = 8;
const PRIME_COLOR = Color3.White();

export async function createBattleStage({ scene, loadUnit, unitPool }: ScreenContext) {
    const models = new Set([...Object.values(SQUAD_UNITS), ...Object.values(ENEMIES)].map(({ model }) => model));
    const containers = new Map(await Promise.all([...models].map(async (id) => [id, await loadUnit(id)] as const)));
    const battlefield = createBattlefield(scene);
    const markers = createMarkers(scene);
    const gates = createGateViews(scene);
    const shadows = createBlobShadows(scene);
    const particles = createParticles(scene, CAMERA_PITCH);
    const numbers = createDamageNumbers(scene, CAMERA_PITCH);
    const samples = [...containers.values()].map((container) => createSample(scene, container));

    markers.prime(PRIME_Y, PRIME_Z);
    gates.prime(PRIME_Z);
    shadows.add(0, PRIME_Z, 1, 0, 1);
    shadows.flush();
    particles.sync(0);
    particles.glow(0, PRIME_Y, PRIME_Z, 1, PRIME_COLOR);
    particles.flush();
    numbers.add(0, PRIME_Y, PRIME_Z, 1_234_567_890, { size: 1, life: 1, color: PRIME_COLOR });
    numbers.sync(0.5);
    battlefield.sync(0);

    await scene.whenReadyAsync();
    renderFrames(scene);
    unitPool.reserve([...containers.values()], RESERVED_PER_MODEL);
    for (const sample of samples) {
        sample.setEnabled(false);
    }
    park();

    function enter() {
        battlefield.setEnabled(true);
    }

    function park() {
        markers.clear();
        gates.clear();
        shadows.clear();
        shadows.flush();
        particles.clear();
        numbers.clear();
        battlefield.setEnabled(false);
    }

    return { containers, battlefield, markers, gates, shadows, particles, numbers, enter, park };
}

export type BattleStage = Awaited<ReturnType<typeof createBattleStage>>;

function createSample(scene: Scene, container: AssetContainer) {
    const holder = new TransformNode('sample', scene);
    holder.position.z = PRIME_Z;
    for (const mesh of instantiateUnit(container, holder).meshes) {
        mesh.overlayColor = PRIME_COLOR;
        mesh.renderOverlay = true;
    }

    return holder;
}

function renderFrames(scene: Scene) {
    for (let frame = 0; frame < PRIME_FRAMES; frame++) {
        scene.render();
    }
}
