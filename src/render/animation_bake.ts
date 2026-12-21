import type { AnimationGroup } from '@babylonjs/core/Animations/animationGroup';
import type { Skeleton } from '@babylonjs/core/Bones/skeleton';
import { Constants } from '@babylonjs/core/Engines/constants';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import type { Scene } from '@babylonjs/core/scene';

export interface ClipSet<T> {
    walk: T;
    stand: T;
    death: T | undefined;
    attacks: T[];
}

export interface BakedClip {
    startFrame: number;
    frameCount: number;
    duration: number;
    shownParts: number[][];
}

interface AnimationBake {
    texture: RawTexture;
    clips: ClipSet<BakedClip>;
}

export const BAKE_FPS = 30;

export function bakeAnimations(
    scene: Scene,
    skeleton: Skeleton,
    skinnedMesh: AbstractMesh,
    meshes: AbstractMesh[],
    animationGroups: ClipSet<AnimationGroup>,
): AnimationBake {
    const floatsPerMatrix = 16;
    const floatsPerPixel = 4;

    const usedGroups = [animationGroups.walk];
    if (animationGroups.stand !== animationGroups.walk) {
        usedGroups.push(animationGroups.stand);
    }
    if (animationGroups.death !== undefined) {
        usedGroups.push(animationGroups.death);
    }
    usedGroups.push(...animationGroups.attacks);

    const floatsPerFrame = (skeleton.bones.length + 1) * floatsPerMatrix;
    const durations = usedGroups.map((group) => group.getLength());
    const frameCounts = durations.map((duration) => Math.max(1, Math.round(duration * BAKE_FPS)) + 1);
    const totalFrames = frameCounts.reduce((total, frames) => total + frames, 0);
    const boneMatrices = new Float32Array(floatsPerFrame * totalFrames);
    const bakedClips = new Map<AnimationGroup, BakedClip>();

    let startFrame = 0;
    usedGroups.forEach((group, index) => {
        const frameCount = frameCounts[index]!;
        const keysPerSecond = group.targetedAnimations[0]?.animation.framePerSecond ?? BAKE_FPS;
        const shownParts: number[][] = [];

        group.start(false, 1, group.from, group.to);
        group.pause();
        for (let frame = 0; frame < frameCount; frame++) {
            group.goToFrame(Math.min(group.to, group.from + (frame / BAKE_FPS) * keysPerSecond));
            skeleton.prepare(true);

            const frameMatrices = skeleton.getTransformMatrices(skinnedMesh);
            boneMatrices.set(frameMatrices, (startFrame + frame) * floatsPerFrame);

            const shown = shownPartsOf(meshes);
            shownParts.push(shown);
        }

        group.stop();
        bakedClips.set(group, { startFrame, frameCount, duration: durations[index]!, shownParts });
        startFrame += frameCount;
    });

    const texture = RawTexture.CreateRGBATexture(
        boneMatrices,
        floatsPerFrame / floatsPerPixel,
        totalFrames,
        scene,
        false,
        false,
        Constants.TEXTURE_NEAREST_SAMPLINGMODE,
        Constants.TEXTURETYPE_FLOAT,
    );

    return {
        texture,
        clips: {
            walk: bakedClips.get(animationGroups.walk)!,
            stand: bakedClips.get(animationGroups.stand)!,
            death: animationGroups.death === undefined ? undefined : bakedClips.get(animationGroups.death),
            attacks: animationGroups.attacks.map((group) => bakedClips.get(group)!),
        },
    };
}

function shownPartsOf(meshes: AbstractMesh[]) {
    const hiddenAbove = 0.5;

    const shown: number[] = [];
    meshes.forEach(({ morphTargetManager }, index) => {
        const collapsedAmount = morphTargetManager?.getTarget(0).influence ?? 0;
        if (collapsedAmount < hiddenAbove) {
            shown.push(index);
        }
    });

    return shown;
}
