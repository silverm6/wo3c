import '@babylonjs/core/Animations/animatable';
import type { AnimationGroup } from '@babylonjs/core/Animations/animationGroup';
import type { AssetContainer, InstantiatedEntries } from '@babylonjs/core/assetContainer';
import { BakedVertexAnimationManager } from '@babylonjs/core/BakedVertexAnimation/bakedVertexAnimationManager';
import type { Color3 } from '@babylonjs/core/Maths/math.color';
import type { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import '@babylonjs/core/Rendering/outlineRenderer';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { MorphTarget } from '@babylonjs/core/Morph/morphTarget';
import type { Node } from '@babylonjs/core/node';
import type { Scene } from '@babylonjs/core/scene';
import { BAKE_FPS, bakeAnimations, morphTargetsOf, type BakedClip, type ClipSet } from './animation_bake';
import type { BlobShadows } from './blob_shadows';
import type { MovingEntity } from '../sim/entities';
import { linearInterpolation } from '../util/math';

export type UnitPool = ReturnType<typeof createUnitPool>;
export type UnitViews<T extends MovingEntity> = ReturnType<typeof createUnitViews<T>>;

interface UnitModel {
    texture: RawTexture;
    clips: ClipSet<BakedClip>;
    shadowSize: number;
    freeViews: UnitView[];
}

interface UnitView {
    model: UnitModel;
    rootNode: TransformNode;
    meshes: AbstractMesh[];
    morphTargets: MorphTarget[];
    vertexAnimationManager: BakedVertexAnimationManager;
    clip: BakedClip;
    clipTime: number;
    clipSpeed: number;
    looping: boolean;
    shadowSize: number;
    flyHeight: number;
    flashTimeLeft: number;
    attackTimeLeft: number;
    lockedHeading: number | undefined;
}

interface Corpse {
    view: UnitView;
    timeLeft: number;
    duration: number;
}

interface UnitViewOptions {
    flyHeight?: number;
    scale?: number;
    heading?: number;
    lockHeading?: boolean;
    castsShadow?: boolean;
    travelsFarFromOrigin?: boolean;
}

const FLASH_DURATION = 0.14;
const FLASH_ALPHA = 0.75;

export function createUnitPool(scene: Scene) {
    const models = new Map<AssetContainer, UnitModel>();

    function addModel(
        container: AssetContainer,
        instance: InstantiatedEntries,
        rootNode: TransformNode,
        meshes: AbstractMesh[],
    ) {
        const skinned = meshes.find((mesh) => mesh.skeleton !== null)!;
        const animationGroups = findClips(instance);
        const { texture, clips } = bakeAnimations(scene, skinned.skeleton!, skinned, meshes, animationGroups);
        const shadowSize = measureShadowSize(rootNode);
        const model: UnitModel = { texture, clips, shadowSize, freeViews: [] };
        models.set(container, model);

        return model;
    }

    function createView(container: AssetContainer): UnitView {
        const rootNode = new TransformNode('unit', scene);
        const { instance, meshes } = instantiateUnit(container, rootNode);
        const model = models.get(container) ?? addModel(container, instance, rootNode, meshes);
        const vertexAnimationManager = new BakedVertexAnimationManager(scene);
        vertexAnimationManager.texture = model.texture;

        for (const mesh of meshes) {
            if (mesh.skeleton !== null) {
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
            model,
            rootNode,
            meshes,
            morphTargets: morphTargetsOf(meshes),
            vertexAnimationManager,
            clip: model.clips.stand,
            clipTime: 0,
            clipSpeed: 1,
            looping: false,
            shadowSize: 0,
            flyHeight: 0,
            flashTimeLeft: 0,
            attackTimeLeft: 0,
            lockedHeading: undefined,
        };
    }

    function takeView(container: AssetContainer) {
        return models.get(container)?.freeViews.pop() ?? createView(container);
    }

    function prebuildViews(containers: AssetContainer[], count: number) {
        const observer = scene.onBeforeRenderObservable.add(() => {
            const containerNeedingMore = containers.find(
                (container) => (models.get(container)?.freeViews.length ?? 0) < count,
            );
            if (containerNeedingMore !== undefined) {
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
            playClip(view, view.model.clips.walk, true, 1, false);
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

export function createUnitViews<T extends MovingEntity>(
    pool: UnitPool,
    shadows: BlobShadows,
    groundHeightAt?: (x: number, z: number) => number,
) {
    const maxCorpseTime = 2.5;

    const views = new Map<T, UnitView>();
    const corpses: Corpse[] = [];

    function addUnit(unit: T, container: AssetContainer, options: UnitViewOptions = {}) {
        const {
            flyHeight = 0,
            scale = 1,
            heading = 0,
            lockHeading = false,
            castsShadow = true,
            travelsFarFromOrigin = false,
        } = options;

        const view = pool.takeView(container);
        const { rootNode } = view;
        for (const mesh of view.meshes) {
            mesh.alwaysSelectAsActiveMesh = travelsFarFromOrigin;
        }

        const groundY = groundHeightAt?.(unit.x, unit.z) ?? 0;
        rootNode.position.set(unit.x, groundY + flyHeight, unit.z);
        rootNode.rotation.y = heading;
        rootNode.scaling.setAll(scale);
        rootNode.setEnabled(true);

        view.flyHeight = flyHeight;
        view.shadowSize = castsShadow ? view.model.shadowSize * scale : 0;
        view.lockedHeading = lockHeading ? heading : undefined;
        view.attackTimeLeft = 0;

        const moving = isMoving(unit);
        loopIdleOrWalk(view, moving);
        views.set(unit, view);
    }

    // Turns to face the target and plays a random attack animation, sped up or slowed down to fit the swing time.
    function playAttack(unit: T, targetX: number, targetZ: number, swingTime: number) {
        const view = views.get(unit);
        if (view === undefined) {
            return;
        }

        const { attacks } = view.model.clips;
        if (attacks.length === 0) {
            return;
        }

        view.rootNode.rotation.y = headingOf(targetX - unit.x, targetZ - unit.z);
        const clip = attacks[Math.floor(Math.random() * attacks.length)]!;

        playClip(view, clip, false, clip.duration / swingTime, false);
        view.attackTimeLeft = swingTime;
    }

    function flash(unit: T, color: Color3) {
        const view = views.get(unit);
        if (view === undefined) {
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
        if (view === undefined) {
            return;
        }

        views.delete(unit);
        const { death } = view.model.clips;
        if (death === undefined) {
            pool.returnView(view);
            return;
        }

        playClip(view, death, false, 1, false);
        const duration = Math.min(death.duration, maxCorpseTime);
        corpses.push({ view, timeLeft: duration, duration });
    }

    function addShadow(view: UnitView, opacity: number) {
        if (view.shadowSize === 0) {
            return;
        }

        const { position } = view.rootNode;
        const groundY = position.y - view.flyHeight;
        shadows.add(position.x, groundY, position.z, view.shadowSize, view.flyHeight, opacity);
    }

    // Units face the way they move unless their facing is fixed, and go back to walking or standing once their attack
    // animation ends. Dead units stay for their death animation, up to a time limit, while their shadow fades.
    function update(interpolation: number, secondsSinceLastUpdate: number) {
        for (const [unit, view] of views) {
            const { position, rotation } = view.rootNode;
            position.x = linearInterpolation(unit.previousX, unit.x, interpolation);
            position.z = linearInterpolation(unit.previousZ, unit.z, interpolation);
            position.y = (groundHeightAt?.(position.x, position.z) ?? 0) + view.flyHeight;
            addShadow(view, 1);
            fadeFlash(view, secondsSinceLastUpdate);

            view.attackTimeLeft = Math.max(0, view.attackTimeLeft - secondsSinceLastUpdate);
            if (view.attackTimeLeft === 0) {
                const moving = isMoving(unit);
                if (view.lockedHeading !== undefined) {
                    rotation.y = view.lockedHeading;
                } else if (moving) {
                    rotation.y = headingOf(unit.velocityX, unit.velocityZ);
                }
                loopIdleOrWalk(view, moving);
            }
            advanceClip(view, secondsSinceLastUpdate);
        }

        for (let index = corpses.length - 1; index >= 0; index--) {
            const corpse = corpses[index]!;
            fadeFlash(corpse.view, secondsSinceLastUpdate);
            corpse.timeLeft -= secondsSinceLastUpdate;
            if (corpse.timeLeft <= 0) {
                pool.returnView(corpse.view);
                corpses.splice(index, 1);
                continue;
            }

            advanceClip(corpse.view, secondsSinceLastUpdate);
            addShadow(corpse.view, corpse.timeLeft / corpse.duration);
        }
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
    }

    return { addUnit, playAttack, flash, playDeath, update, dispose };
}

// Models face -X after glTF import, so the heading is measured from -X.
export function headingOf(directionX: number, directionZ: number) {
    return Math.atan2(directionZ, -directionX);
}

export function findClips(entry: InstantiatedEntries): ClipSet<AnimationGroup> {
    const normalizedClips = entry.animationGroups.map((group) => ({
        group,
        name: group.name.toLowerCase().replaceAll(/[\s-]/g, ''),
    }));

    function matching(pattern: RegExp) {
        return normalizedClips.filter((clip) => pattern.test(clip.name)).map((clip) => clip.group);
    }

    const [stand] = matching(/^stand1?$/);
    const [walk = stand] = matching(/^walk$/);
    if (walk === undefined) {
        throw new Error('Models need a stand or walk clip');
    }

    const [death] = matching(/^death$/);
    const attacks = matching(/^attack\d*$/);

    return { walk, stand: stand ?? walk, death, attacks };
}

function returnView(view: UnitView) {
    view.flashTimeLeft = 0;
    for (const mesh of view.meshes) {
        mesh.renderOverlay = false;
    }
    view.rootNode.setEnabled(false);
    view.model.freeViews.push(view);
}

function isMoving(unit: MovingEntity) {
    return unit.velocityX !== 0 || unit.velocityZ !== 0;
}

function playClip(view: UnitView, clip: BakedClip, looping: boolean, speed: number, randomStart: boolean) {
    view.clip = clip;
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
    const clip = moving ? view.model.clips.walk : view.model.clips.stand;
    if (view.clip === clip && view.looping) {
        return;
    }

    playClip(view, clip, true, 1, true);
}

function advanceClip(view: UnitView, secondsSinceLastUpdate: number) {
    view.clipTime += secondsSinceLastUpdate * view.clipSpeed;
    applyClipPose(view);
}

function applyClipPose(view: UnitView) {
    const { clip } = view;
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

// Looping animations start over at the end; others stop on their last frame.
function clipTimeOf(view: UnitView, clip: BakedClip) {
    if (!view.looping) {
        return Math.min(view.clipTime, (clip.frameCount - 0.5) / BAKE_FPS);
    }

    const loopDuration = (clip.frameCount - 1) / BAKE_FPS;

    return loopDuration > 0 ? view.clipTime % loopDuration : 0;
}

function fadeFlash(view: UnitView, secondsSinceLastUpdate: number) {
    if (view.flashTimeLeft <= 0) {
        return;
    }

    view.flashTimeLeft = Math.max(0, view.flashTimeLeft - secondsSinceLastUpdate);
    for (const mesh of view.meshes) {
        mesh.overlayAlpha = (FLASH_ALPHA * view.flashTimeLeft) / FLASH_DURATION;
        mesh.renderOverlay = view.flashTimeLeft > 0;
    }
}

// Based on the model's average width and depth.
function measureShadowSize(rootNode: TransformNode) {
    const shadowSizeRatio = 0.32;

    const { min, max } = rootNode.getHierarchyBoundingVectors(true, (mesh) => mesh.isEnabled(false));

    return ((max.x - min.x + max.z - min.z) / 2) * shadowSizeRatio;
}

function instantiateUnit(container: AssetContainer, parent: TransformNode) {
    const instance = container.instantiateModelsToScene((name) => name, false, { doNotInstantiate: true });
    for (const root of instance.rootNodes) {
        root.parent = parent;
        hideHeroGlow(root);
    }

    const meshes = instance.rootNodes.flatMap((root) => root.getChildMeshes(false, (node) => node.isEnabled(false)));
    for (const { morphTargetManager } of meshes) {
        if (morphTargetManager !== null) {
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
