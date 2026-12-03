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
    startFrame: number;
    frameCount: number;
    duration: number;
    morphWeights: Float32Array;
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
    skinnedMesh: AbstractMesh,
    meshes: AbstractMesh[],
    animationGroups: ClipSet<AnimationGroup>,
): AnimationBake {
    const clipGroups = [animationGroups.walk, animationGroups.stand, animationGroups.death, ...animationGroups.attacks];
    const uniqueGroups = new Set(clipGroups);
    const usedGroups = [...uniqueGroups].filter((group) => group !== undefined);
    const targets = morphTargetsOf(meshes);
    const floatsPerFrame = (skeleton.bones.length + 1) * FLOATS_PER_MATRIX;
    const frameCounts = usedGroups.map((group) => Math.max(1, Math.round(group.getLength() * BAKE_FPS)) + 1);
    const totalFrames = frameCounts.reduce((total, frames) => total + frames, 0);
    const boneMatrices = new Float32Array(floatsPerFrame * totalFrames);
    const bakedClips = new Map<AnimationGroup, BakedClip>();

    let startFrame = 0;
    usedGroups.forEach((group, index) => {
        const frameCount = frameCounts[index]!;
        const keysPerSecond = group.targetedAnimations[0]?.animation.framePerSecond ?? BAKE_FPS;
        const morphWeights = new Float32Array(frameCount * targets.length);
        group.start(false, 1, group.from, group.to);
        group.pause();
        for (let frame = 0; frame < frameCount; frame++) {
            group.goToFrame(Math.min(group.to, group.from + (frame / BAKE_FPS) * keysPerSecond));
            skeleton.prepare(true);
            boneMatrices.set(skeleton.getTransformMatrices(skinnedMesh), (startFrame + frame) * floatsPerFrame);
            targets.forEach((target, targetIndex) => {
                morphWeights[frame * targets.length + targetIndex] = target.influence;
            });
        }
        group.stop();
        bakedClips.set(group, { startFrame, frameCount, duration: group.getLength(), morphWeights });
        startFrame += frameCount;
    });

    const texture = RawTexture.CreateRGBATexture(
        boneMatrices,
        floatsPerFrame / FLOATS_PER_PIXEL,
        totalFrames,
        scene,
        false,
        false,
        Constants.TEXTURE_NEAREST_SAMPLINGMODE,
        Constants.TEXTURETYPE_FLOAT,
    );

    function bakedClipFor(group: AnimationGroup | undefined) {
        return group ? bakedClips.get(group) : undefined;
    }

    return {
        texture,
        clips: {
            walk: bakedClipFor(animationGroups.walk),
            stand: bakedClipFor(animationGroups.stand),
            death: bakedClipFor(animationGroups.death),
            attacks: animationGroups.attacks.map((group) => bakedClips.get(group)!),
        },
    };
}
