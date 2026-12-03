import type { AnimationGroup } from '@babylonjs/core/Animations/animationGroup';
import type { Skeleton } from '@babylonjs/core/Bones/skeleton';
import { Constants } from '@babylonjs/core/Engines/constants';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import type { MorphTarget } from '@babylonjs/core/Morph/morphTarget';
import type { Scene } from '@babylonjs/core/scene';

export const BAKE_FPS = 30;

const FLOATS_PER_MATRIX = 16;
const FLOATS_PER_PIXEL = 4;

export interface ClipSet<T> {
    walk: T | undefined;
    stand: T | undefined;
    death: T | undefined;
    attacks: T[];
}

export interface BakedClip {
    start: number;
    frames: number;
    duration: number;
    weights: Float32Array;
}

export interface AnimationBake {
    texture: RawTexture;
    clips: ClipSet<BakedClip>;
}

export function morphTargetsOf(meshes: AbstractMesh[]) {
    const targets: MorphTarget[] = [];
    for (const { morphTargetManager } of meshes) {
        if (!morphTargetManager) {
            continue;
        }

        for (let index = 0; index < morphTargetManager.numTargets; index++) {
            targets.push(morphTargetManager.getTarget(index));
        }
    }

    return targets;
}

export function bakeAnimations(
    scene: Scene,
    skeleton: Skeleton,
    skinned: AbstractMesh,
    meshes: AbstractMesh[],
    groups: ClipSet<AnimationGroup>,
): AnimationBake {
    const clips = [groups.walk, groups.stand, groups.death, ...groups.attacks];
    const unique = new Set(clips);
    const used = [...unique].filter((group) => group !== undefined);
    const targets = morphTargetsOf(meshes);
    const floatsPerFrame = (skeleton.bones.length + 1) * FLOATS_PER_MATRIX;
    const frameCounts = used.map((group) => Math.max(1, Math.round(group.getLength() * BAKE_FPS)) + 1);
    const totalFrames = frameCounts.reduce((total, frames) => total + frames, 0);
    const data = new Float32Array(floatsPerFrame * totalFrames);
    const baked = new Map<AnimationGroup, BakedClip>();

    let start = 0;
    used.forEach((group, index) => {
        const frames = frameCounts[index]!;
        const keysPerSecond = group.targetedAnimations[0]?.animation.framePerSecond ?? BAKE_FPS;
        const weights = new Float32Array(frames * targets.length);
        group.start(false, 1, group.from, group.to);
        group.pause();
        for (let frame = 0; frame < frames; frame++) {
            group.goToFrame(Math.min(group.to, group.from + (frame / BAKE_FPS) * keysPerSecond));
            skeleton.prepare(true);
            data.set(skeleton.getTransformMatrices(skinned), (start + frame) * floatsPerFrame);
            targets.forEach((target, targetIndex) => {
                weights[frame * targets.length + targetIndex] = target.influence;
            });
        }
        group.stop();
        baked.set(group, { start, frames, duration: group.getLength(), weights });
        start += frames;
    });

    const texture = RawTexture.CreateRGBATexture(
        data,
        floatsPerFrame / FLOATS_PER_PIXEL,
        totalFrames,
        scene,
        false,
        false,
        Constants.TEXTURE_NEAREST_SAMPLINGMODE,
        Constants.TEXTURETYPE_FLOAT,
    );

    function bakedOf(group: AnimationGroup | undefined) {
        return group ? baked.get(group) : undefined;
    }

    return {
        texture,
        clips: {
            walk: bakedOf(groups.walk),
            stand: bakedOf(groups.stand),
            death: bakedOf(groups.death),
            attacks: groups.attacks.map((group) => baked.get(group)!),
        },
    };
}
