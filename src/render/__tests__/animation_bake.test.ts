import { readFileSync } from 'node:fs';
import type { AnimationGroup } from '@babylonjs/core/Animations/animationGroup';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';
import { Scene } from '@babylonjs/core/scene';
import { registerBuiltInLoaders } from '@babylonjs/loaders/dynamic';
import { describe, expect, it } from 'vitest';
import { BAKE_FPS, bakeAnimations } from '../animation_bake';

registerBuiltInLoaders();

const FLOATS_PER_FRAME_PER_BONE = 16;

describe('bakeAnimations', () => {
    it('bakes every used clip of a model into one texture, frame by frame', async () => {
        const { scene, skeleton, skinned, meshes, clip } = await loadModel('ghoul');
        const groups = { walk: clip('walk'), stand: clip('stand'), death: clip('death'), attacks: [clip('attack1')] };
        const bake = bakeAnimations(scene, skeleton, skinned, meshes, groups);
        const floatsPerFrame = (skeleton.bones.length + 1) * FLOATS_PER_FRAME_PER_BONE;

        const { walk, stand, death, attacks } = bake.clips;
        expect(walk!.startFrame).toBe(0);
        expect(stand!.startFrame).toBe(walk!.frameCount);
        expect(death!.startFrame).toBe(stand!.startFrame + stand!.frameCount);
        expect(attacks[0]!.startFrame).toBe(death!.startFrame + death!.frameCount);
        expect(death!.frameCount).toBe(Math.round(groups.death.getLength() * BAKE_FPS) + 1);
        const textureSize = bake.texture.getSize();
        expect(textureSize).toEqual({
            width: floatsPerFrame / 4,
            height: attacks[0]!.startFrame + attacks[0]!.frameCount,
        });
    });

    it('stores the same bone matrices the live animation produces', async () => {
        const { scene, skeleton, skinned, meshes, clip } = await loadModel('ghoul');
        const death = clip('death');
        const attack = clip('attack1');
        const captured: Float32Array[] = [];
        const original = skeleton.getTransformMatrices.bind(skeleton);
        skeleton.getTransformMatrices = (mesh) => {
            const matrices = original(mesh);
            const copy = matrices.slice();
            captured.push(copy);
            return matrices;
        };
        const bake = bakeAnimations(scene, skeleton, skinned, meshes, {
            walk: death,
            stand: death,
            death,
            attacks: [attack],
        });
        skeleton.getTransformMatrices = original;

        function read() {
            skeleton.prepare(true);
            return original(skinned).slice();
        }

        const deathClip = bake.clips.death!;
        const attackClip = bake.clips.attacks[0]!;
        const lastDeath = deathClip.frameCount - 1;
        const liveDeath = liveFrame(death, lastDeath, read);
        const liveAttack = liveFrame(attack, 5, read);
        expect(captured[deathClip.startFrame + lastDeath]).toEqual(liveDeath);
        expect(captured[attackClip.startFrame + 5]).toEqual(liveAttack);
        expect(captured[deathClip.startFrame]).not.toEqual(captured[deathClip.startFrame + lastDeath]);
        expect(captured[attackClip.startFrame]).not.toEqual(captured[attackClip.startFrame + 5]);
    });

    it('records the geoset visibility weights of every frame', async () => {
        const { scene, skeleton, skinned, meshes, clip } = await loadModel('elf_archer');
        const walkGroup = clip('walk');
        const bake = bakeAnimations(scene, skeleton, skinned, meshes, {
            walk: walkGroup,
            stand: walkGroup,
            death: walkGroup,
            attacks: [],
        });
        const { walk } = bake.clips;
        const targets = meshes.reduce((total, mesh) => total + (mesh.morphTargetManager?.numTargets ?? 0), 0);
        expect(targets).toBeGreaterThan(0);
        expect(walk.morphWeights).toHaveLength(walk.frameCount * targets);
        const weights = [...walk.morphWeights];
        const hidesSomething = weights.some((weight) => weight === 1);
        expect(hidesSomething).toBe(true);
    });
});

async function loadModel(id: string) {
    const engine = new NullEngine();
    const scene = new Scene(engine);
    const bytes = readFileSync(`public/units/${id}.glb`);
    const data = new Uint8Array(bytes);
    const container = await LoadAssetContainerAsync(data, scene, { pluginExtension: '.glb' });
    const entry = container.instantiateModelsToScene((name) => name, false, { doNotInstantiate: true });
    const meshes = entry.rootNodes.flatMap((root) => root.getChildMeshes(false));
    const skinned = meshes.find((mesh) => mesh.skeleton)!;
    const groups = entry.animationGroups;
    for (const group of groups) {
        group.stop();
    }

    function clip(name: string) {
        return groups.find((group) => group.name.toLowerCase().replaceAll(/[\s-]/g, '') === name)!;
    }

    return { scene, skeleton: skinned.skeleton!, skinned, meshes, clip };
}

function liveFrame(group: AnimationGroup, frame: number, read: () => Float32Array) {
    const keysPerSecond = group.targetedAnimations[0]!.animation.framePerSecond;
    group.start(false, 1, group.from, group.to);
    group.pause();
    group.goToFrame(Math.min(group.to, group.from + (frame / BAKE_FPS) * keysPerSecond));
    const matrices = read();
    group.stop();

    return matrices;
}
