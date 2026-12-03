import '@babylonjs/core/Animations/animatable';
import type { AnimationGroup } from '@babylonjs/core/Animations/animationGroup';
import type { AssetContainer, InstantiatedEntries } from '@babylonjs/core/assetContainer';
import { BakedVertexAnimationManager } from '@babylonjs/core/BakedVertexAnimation/bakedVertexAnimationManager';
import type { Color3 } from '@babylonjs/core/Maths/math.color';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import '@babylonjs/core/Rendering/outlineRenderer';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { MorphTarget } from '@babylonjs/core/Morph/morphTarget';
import type { Node } from '@babylonjs/core/node';
import type { Scene } from '@babylonjs/core/scene';
import {
    BAKE_FPS,
    bakeAnimations,
    morphTargetsOf,
    type AnimationBake,
    type BakedClip,
    type ClipSet,
} from './animation_bake';
import type { BlobShadows } from './blob_shadows';
import type { MovingEntity } from '../sim/entities';
import { swapRemove } from '../util/swap_remove';

interface UnitView {
    container: AssetContainer;
    rootNode: TransformNode;
    meshes: AbstractMesh[];
    morphTargets: MorphTarget[];
    vertexAnimationManager: BakedVertexAnimationManager;
    clips: ClipSet<BakedClip>;
    clip: BakedClip | undefined;
    clipTime: number;
    clipSpeed: number;
    looping: boolean;
    shadowSize: number;
    flashTimeLeft: number;
    attackTimeLeft: number;
    lockedHeading: number | undefined;
    alwaysWalk: boolean;
}

interface Corpse {
    view: UnitView;
    timeLeft: number;
    duration: number;
}

export interface UnitViewOptions {
    flyHeight?: number;
    scale?: number;
    heading?: number;
    lockHeading?: boolean;
    alwaysWalk?: boolean;
}

const MAX_CORPSE_TIME = 2.5;
const FLASH_DURATION = 0.14;
const FLASH_ALPHA = 0.75;
const SHADOW_SIZE_RATIO = 0.32;
const shadowSizes = new WeakMap<AssetContainer, number>();

export function createUnitPool(scene: Scene) {
    const freeViews = new Map<AssetContainer, UnitView[]>();
    const bakes = new Map<AssetContainer, AnimationBake>();

    function bakeFor(container: AssetContainer, instance: InstantiatedEntries, meshes: AbstractMesh[]) {
        let bake = bakes.get(container);
        if (!bake) {
            const skinned = meshes.find((mesh) => mesh.skeleton)!;
            bake = bakeAnimations(scene, skinned.skeleton!, skinned, meshes, findClips(instance));
            bakes.set(container, bake);
        }

        return bake;
    }

    function createView(container: AssetContainer): UnitView {
        const rootNode = new TransformNode('unit', scene);
        const { instance, meshes } = instantiateUnit(container, rootNode);
        const bake = bakeFor(container, instance, meshes);
        const vertexAnimationManager = new BakedVertexAnimationManager(scene);
        vertexAnimationManager.texture = bake.texture;
        for (const mesh of meshes) {
            if (mesh.skeleton) {
                mesh.bakedVertexAnimationManager = vertexAnimationManager;
            }
        }
        for (const skeleton of instance.skeletons) {
            for (const bone of skeleton.bones) {
                bone.linkTransformNode(null);
            }
        }
        for (const group of instance.animationGroups) {
            group.dispose();
        }
        rootNode.setEnabled(false);

        return {
            container,
            rootNode,
            meshes,
            morphTargets: morphTargetsOf(meshes),
            vertexAnimationManager,
            clips: bake.clips,
            clip: undefined,
            clipTime: 0,
            clipSpeed: 1,
            looping: false,
            shadowSize: 0,
            flashTimeLeft: 0,
            attackTimeLeft: 0,
            lockedHeading: undefined,
            alwaysWalk: false,
        };
    }

    function takeView(container: AssetContainer) {
        return freeViews.get(container)?.pop() ?? createView(container);
    }

    function returnView(view: UnitView) {
        view.clip = undefined;
        view.flashTimeLeft = 0;
        for (const mesh of view.meshes) {
            mesh.renderOverlay = false;
        }
        view.rootNode.setEnabled(false);

        const views = freeViews.get(view.container);
        if (views) {
            views.push(view);
        } else {
            freeViews.set(view.container, [view]);
        }
    }

    function prebuildViews(containers: AssetContainer[], count: number) {
        const observer = scene.onBeforeRenderObservable.add(() => {
            const containerNeedingMore = containers.find(
                (container) => (freeViews.get(container)?.length ?? 0) < count,
            );
            if (containerNeedingMore) {
                const view = createView(containerNeedingMore);
                returnView(view);
            } else {
                scene.onBeforeRenderObservable.remove(observer);
            }
        });
    }

    function warmUp(containers: AssetContainer[], z: number, overlayColor: Color3) {
        const warmUpViews = containers.map((container) => {
            const view = takeView(container);
            view.rootNode.position.set(0, 0, z);
            view.rootNode.setEnabled(true);
            playClip(view, view.clips.walk ?? view.clips.stand ?? view.clips.attacks[0], true, 1, false);
            for (const mesh of view.meshes) {
                mesh.overlayColor = overlayColor;
                mesh.renderOverlay = true;
            }

            return view;
        });

        return () => {
            for (const view of warmUpViews) {
                returnView(view);
            }
        };
    }

    return { takeView, returnView, prebuildViews, warmUp };
}

export type UnitPool = ReturnType<typeof createUnitPool>;

export function createUnitViews<T extends MovingEntity>(pool: UnitPool, shadows: BlobShadows) {
    const views = new Map<T, UnitView>();
    const corpses: Corpse[] = [];

    function addUnit(unit: T, container: AssetContainer, options: UnitViewOptions = {}) {
        const { flyHeight = 0, scale = 1, heading = 0, lockHeading = false, alwaysWalk = false } = options;
        const view = pool.takeView(container);
        const { rootNode } = view;
        rootNode.position.set(unit.x, flyHeight, unit.z);
        rootNode.rotation.y = heading;
        rootNode.scaling.setAll(scale);
        rootNode.setEnabled(true);
        view.shadowSize = shadowSizeOf(container, view.meshes, scale);
        view.lockedHeading = lockHeading ? heading : undefined;
        view.alwaysWalk = alwaysWalk;
        view.attackTimeLeft = 0;
        loopIdleOrWalk(view, alwaysWalk || isMoving(unit));
        views.set(unit, view);
    }

    function playAttack(unit: T, targetX: number, targetZ: number, swingTime: number) {
        const view = views.get(unit);
        if (!view) {
            return;
        }

        view.rootNode.rotation.y = headingOf(targetX - unit.x, targetZ - unit.z);
        const clip = view.clips.attacks[Math.floor(Math.random() * view.clips.attacks.length)];
        if (!clip) {
            return;
        }

        playClip(view, clip, false, clip.duration / swingTime, false);
        view.attackTimeLeft = swingTime;
    }

    function flash(unit: T, color: Color3) {
        const view = views.get(unit);
        if (!view) {
            return;
        }

        view.flashTimeLeft = FLASH_DURATION;
        for (const mesh of view.meshes) {
            mesh.overlayColor = color;
            mesh.overlayAlpha = FLASH_ALPHA;
            mesh.renderOverlay = true;
        }
    }

    function playDeath(unit: T) {
        const view = views.get(unit);
        if (!view) {
            return;
        }

        views.delete(unit);
        const { death } = view.clips;
        if (!death) {
            pool.returnView(view);
            return;
        }

        playClip(view, death, false, 1, false);
        const duration = Math.min(death.duration, MAX_CORPSE_TIME);
        corpses.push({ view, timeLeft: duration, duration });
    }

    function update(interpolation: number, deltaTime: number) {
        shadows.clear();
        for (const [unit, view] of views) {
            const { position, rotation } = view.rootNode;
            position.x = unit.previousX + (unit.x - unit.previousX) * interpolation;
            position.z = unit.previousZ + (unit.z - unit.previousZ) * interpolation;
            shadows.add(position.x, position.z, view.shadowSize, position.y, 1);
            fadeFlash(view, deltaTime);

            view.attackTimeLeft = Math.max(0, view.attackTimeLeft - deltaTime);
            if (view.attackTimeLeft === 0) {
                const moving = isMoving(unit);
                if (view.lockedHeading !== undefined) {
                    rotation.y = view.lockedHeading;
                } else if (moving) {
                    rotation.y = headingOf(unit.velocityX, unit.velocityZ);
                }
                loopIdleOrWalk(view, view.alwaysWalk || moving);
            }
            advanceClip(view, deltaTime);
        }

        for (let index = corpses.length - 1; index >= 0; index--) {
            const corpse = corpses[index]!;
            fadeFlash(corpse.view, deltaTime);
            corpse.timeLeft -= deltaTime;
            if (corpse.timeLeft <= 0) {
                pool.returnView(corpse.view);
                swapRemove(corpses, index);
                continue;
            }

            advanceClip(corpse.view, deltaTime);
            const { position } = corpse.view.rootNode;
            shadows.add(position.x, position.z, corpse.view.shadowSize, position.y, corpse.timeLeft / corpse.duration);
        }
        shadows.flush();
    }

    function dispose() {
        for (const view of views.values()) {
            pool.returnView(view);
        }
        for (const corpse of corpses) {
            pool.returnView(corpse.view);
        }
        views.clear();
        corpses.length = 0;
        shadows.clear();
        shadows.flush();
    }

    return { addUnit, playAttack, flash, playDeath, update, dispose };
}

export type UnitViews<T extends MovingEntity> = ReturnType<typeof createUnitViews<T>>;

// Models face -X after glTF import, so the heading is measured from -X.
export function headingOf(directionX: number, directionZ: number) {
    return Math.atan2(directionZ, -directionX);
}

function isMoving(unit: MovingEntity) {
    return unit.velocityX !== 0 || unit.velocityZ !== 0;
}

function playClip(view: UnitView, clip: BakedClip | undefined, looping: boolean, speed: number, randomStart: boolean) {
    view.clip = clip;
    if (!clip) {
        return;
    }

    view.clipTime = randomStart ? Math.random() * clip.duration : 0;
    view.clipSpeed = speed;
    view.looping = looping;
    view.vertexAnimationManager.setAnimationParameters(
        clip.startFrame,
        clip.startFrame + clip.frameCount - 1,
        0,
        BAKE_FPS,
    );
    applyClipPose(view);
}

function loopIdleOrWalk(view: UnitView, moving: boolean) {
    const clip = (moving ? view.clips.walk : view.clips.stand) ?? view.clips.walk;
    if (!clip || (view.clip === clip && view.looping)) {
        return;
    }

    playClip(view, clip, true, 1, true);
}

function advanceClip(view: UnitView, deltaTime: number) {
    if (!view.clip) {
        return;
    }

    view.clipTime += deltaTime * view.clipSpeed;
    applyClipPose(view);
}

function applyClipPose(view: UnitView) {
    const clip = view.clip!;
    const time = clipTimeOf(view, clip);
    view.vertexAnimationManager.time = time;

    const { morphTargets } = view;
    if (morphTargets.length === 0) {
        return;
    }

    const frame = Math.min(clip.frameCount - 1, Math.floor(time * BAKE_FPS));
    const weightOffset = frame * morphTargets.length;
    morphTargets.forEach((target, index) => {
        const weight = clip.morphWeights[weightOffset + index]!;
        if (target.influence !== weight) {
            target.influence = weight;
        }
    });
}

function clipTimeOf(view: UnitView, clip: BakedClip) {
    if (!view.looping) {
        return Math.min(view.clipTime, (clip.frameCount - 0.5) / BAKE_FPS);
    }

    const loopDuration = (clip.frameCount - 1) / BAKE_FPS;

    return loopDuration > 0 ? view.clipTime % loopDuration : 0;
}

function fadeFlash(view: UnitView, deltaTime: number) {
    if (view.flashTimeLeft <= 0) {
        return;
    }

    view.flashTimeLeft = Math.max(0, view.flashTimeLeft - deltaTime);
    for (const mesh of view.meshes) {
        mesh.overlayAlpha = (FLASH_ALPHA * view.flashTimeLeft) / FLASH_DURATION;
        mesh.renderOverlay = view.flashTimeLeft > 0;
    }
}

function shadowSizeOf(container: AssetContainer, meshes: AbstractMesh[], scale: number) {
    let shadowSize = shadowSizes.get(container);
    if (shadowSize === undefined) {
        shadowSize = measureShadowSize(meshes) / scale;
        shadowSizes.set(container, shadowSize);
    }

    return shadowSize * scale;
}

function measureShadowSize(meshes: AbstractMesh[]) {
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const mesh of meshes) {
        mesh.computeWorldMatrix(true);
        const { minimumWorld, maximumWorld } = mesh.getBoundingInfo().boundingBox;
        minX = Math.min(minX, minimumWorld.x);
        maxX = Math.max(maxX, maximumWorld.x);
        minZ = Math.min(minZ, minimumWorld.z);
        maxZ = Math.max(maxZ, maximumWorld.z);
    }

    return ((maxX - minX + maxZ - minZ) / 2) * SHADOW_SIZE_RATIO;
}

function instantiateUnit(container: AssetContainer, parent: TransformNode) {
    const instance = container.instantiateModelsToScene((name) => name, false, { doNotInstantiate: true });
    for (const root of instance.rootNodes) {
        root.parent = parent;
        hideHeroGlow(root);
    }
    const meshes = instance.rootNodes.flatMap((root) => root.getChildMeshes(false, (node) => node.isEnabled(false)));
    for (const mesh of meshes) {
        mesh.isPickable = false;
    }
    for (const { morphTargetManager } of meshes) {
        if (morphTargetManager) {
            morphTargetManager.numMaxInfluencers = morphTargetManager.numTargets;
        }
    }
    for (const group of instance.animationGroups) {
        group.stop();
    }

    return { instance, meshes };
}

function hideHeroGlow(root: Node) {
    for (const glow of root.getChildMeshes(false, (node) => node.name.startsWith('HeroGlow'))) {
        glow.setEnabled(false);
    }
}

export function findClips(entry: InstantiatedEntries): ClipSet<AnimationGroup> {
    const normalizedClips = entry.animationGroups.map((group) => ({
        group,
        name: group.name.toLowerCase().replaceAll(/[\s-]/g, ''),
    }));

    function matching(pattern: RegExp) {
        return normalizedClips.filter((clip) => pattern.test(clip.name)).map((clip) => clip.group);
    }

    return {
        walk: matching(/^walk$/)[0],
        stand: matching(/^stand1?$/)[0],
        death: matching(/^death$/)[0],
        attacks: matching(/^attack\d*$/),
    };
}
