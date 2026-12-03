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
import type { Moving } from '../sim/entities';
import { swapRemove } from '../util/swap_remove';

interface UnitView {
    container: AssetContainer;
    holder: TransformNode;
    meshes: AbstractMesh[];
    morphTargets: MorphTarget[];
    manager: BakedVertexAnimationManager;
    clips: ClipSet<BakedClip>;
    clip: BakedClip | undefined;
    clipTime: number;
    clipSpeed: number;
    looping: boolean;
    footprint: number;
    flashFor: number;
    busyFor: number;
    lockedHeading: number | undefined;
    marching: boolean;
}

interface Corpse {
    view: UnitView;
    timeLeft: number;
    life: number;
}

export interface UnitViewOptions {
    flyHeight?: number;
    scale?: number;
    heading?: number;
    lockHeading?: boolean;
    marching?: boolean;
}

const CORPSE_TIME = 2.5;
const FLASH_TIME = 0.14;
const FLASH_ALPHA = 0.75;
const FOOTPRINT_SHARE = 0.32;
const footprints = new WeakMap<AssetContainer, number>();

export function createUnitPool(scene: Scene) {
    const free = new Map<AssetContainer, UnitView[]>();
    const bakes = new Map<AssetContainer, AnimationBake>();

    function bakeOf(container: AssetContainer, entry: InstantiatedEntries, meshes: AbstractMesh[]) {
        let bake = bakes.get(container);
        if (!bake) {
            const skinned = meshes.find((mesh) => mesh.skeleton)!;
            bake = bakeAnimations(scene, skinned.skeleton!, skinned, meshes, findClips(entry));
            bakes.set(container, bake);
        }

        return bake;
    }

    function create(container: AssetContainer): UnitView {
        const holder = new TransformNode('unit', scene);
        const { entry, meshes } = instantiateUnit(container, holder);
        const bake = bakeOf(container, entry, meshes);
        const manager = new BakedVertexAnimationManager(scene);
        manager.texture = bake.texture;
        for (const mesh of meshes) {
            if (mesh.skeleton) {
                mesh.bakedVertexAnimationManager = manager;
            }
        }
        for (const skeleton of entry.skeletons) {
            for (const bone of skeleton.bones) {
                bone.linkTransformNode(null);
            }
        }
        for (const group of entry.animationGroups) {
            group.dispose();
        }
        holder.setEnabled(false);

        return {
            container,
            holder,
            meshes,
            morphTargets: morphTargetsOf(meshes),
            manager,
            clips: bake.clips,
            clip: undefined,
            clipTime: 0,
            clipSpeed: 1,
            looping: false,
            footprint: 0,
            flashFor: 0,
            busyFor: 0,
            lockedHeading: undefined,
            marching: false,
        };
    }

    function take(container: AssetContainer) {
        return free.get(container)?.pop() ?? create(container);
    }

    function give(view: UnitView) {
        view.clip = undefined;
        view.flashFor = 0;
        for (const mesh of view.meshes) {
            mesh.renderOverlay = false;
        }
        view.holder.setEnabled(false);

        const views = free.get(view.container);
        if (views) {
            views.push(view);
        } else {
            free.set(view.container, [view]);
        }
    }

    function reserve(containers: AssetContainer[], count: number) {
        const observer = scene.onBeforeRenderObservable.add(() => {
            const short = containers.find((container) => (free.get(container)?.length ?? 0) < count);
            if (short) {
                const view = create(short);
                give(view);
            } else {
                scene.onBeforeRenderObservable.remove(observer);
            }
        });
    }

    function warmUp(containers: AssetContainer[], z: number, overlay: Color3) {
        const primed = containers.map((container) => {
            const view = take(container);
            view.holder.position.set(0, 0, z);
            view.holder.setEnabled(true);
            play(view, view.clips.walk ?? view.clips.stand ?? view.clips.attacks[0], true, 1, false);
            for (const mesh of view.meshes) {
                mesh.overlayColor = overlay;
                mesh.renderOverlay = true;
            }

            return view;
        });

        return () => {
            for (const view of primed) {
                give(view);
            }
        };
    }

    return { take, give, reserve, warmUp };
}

export type UnitPool = ReturnType<typeof createUnitPool>;

export function createUnitViews<T extends Moving>(pool: UnitPool, shadows: BlobShadows) {
    const views = new Map<T, UnitView>();
    const corpses: Corpse[] = [];

    function add(unit: T, container: AssetContainer, options: UnitViewOptions = {}) {
        const { flyHeight = 0, scale = 1, heading = 0, lockHeading = false, marching = false } = options;
        const view = pool.take(container);
        const { holder } = view;
        holder.position.set(unit.x, flyHeight, unit.z);
        holder.rotation.y = heading;
        holder.scaling.setAll(scale);
        holder.setEnabled(true);
        view.footprint = footprintOf(container, view.meshes, scale);
        view.lockedHeading = lockHeading ? heading : undefined;
        view.marching = marching;
        view.busyFor = 0;
        loop(view, marching || isMoving(unit));
        views.set(unit, view);
    }

    function attack(unit: T, targetX: number, targetZ: number, swing: number) {
        const view = views.get(unit);
        if (!view) {
            return;
        }

        view.holder.rotation.y = headingOf(targetX - unit.x, targetZ - unit.z);
        const clip = view.clips.attacks[Math.floor(Math.random() * view.clips.attacks.length)];
        if (!clip) {
            return;
        }

        play(view, clip, false, clip.duration / swing, false);
        view.busyFor = swing;
    }

    function flash(unit: T, color: Color3) {
        const view = views.get(unit);
        if (!view) {
            return;
        }

        view.flashFor = FLASH_TIME;
        for (const mesh of view.meshes) {
            mesh.overlayColor = color;
            mesh.overlayAlpha = FLASH_ALPHA;
            mesh.renderOverlay = true;
        }
    }

    function die(unit: T) {
        const view = views.get(unit);
        if (!view) {
            return;
        }

        views.delete(unit);
        const { death } = view.clips;
        if (!death) {
            pool.give(view);
            return;
        }

        play(view, death, false, 1, false);
        const life = Math.min(death.duration, CORPSE_TIME);
        corpses.push({ view, timeLeft: life, life });
    }

    function sync(alpha: number, deltaTime: number) {
        shadows.clear();
        for (const [unit, view] of views) {
            const { position, rotation } = view.holder;
            position.x = unit.previousX + (unit.x - unit.previousX) * alpha;
            position.z = unit.previousZ + (unit.z - unit.previousZ) * alpha;
            shadows.add(position.x, position.z, view.footprint, position.y, 1);
            fadeFlash(view, deltaTime);

            view.busyFor = Math.max(0, view.busyFor - deltaTime);
            if (view.busyFor === 0) {
                const moving = isMoving(unit);
                if (view.lockedHeading !== undefined) {
                    rotation.y = view.lockedHeading;
                } else if (moving) {
                    rotation.y = headingOf(unit.velocityX, unit.velocityZ);
                }
                loop(view, view.marching || moving);
            }
            advanceClip(view, deltaTime);
        }

        for (let index = corpses.length - 1; index >= 0; index--) {
            const corpse = corpses[index]!;
            fadeFlash(corpse.view, deltaTime);
            corpse.timeLeft -= deltaTime;
            if (corpse.timeLeft <= 0) {
                pool.give(corpse.view);
                swapRemove(corpses, index);
                continue;
            }

            advanceClip(corpse.view, deltaTime);
            const { position } = corpse.view.holder;
            shadows.add(position.x, position.z, corpse.view.footprint, position.y, corpse.timeLeft / corpse.life);
        }
        shadows.flush();
    }

    function dispose() {
        for (const view of views.values()) {
            pool.give(view);
        }
        for (const corpse of corpses) {
            pool.give(corpse.view);
        }
        views.clear();
        corpses.length = 0;
        shadows.clear();
        shadows.flush();
    }

    return { add, attack, flash, die, sync, dispose };
}

export type UnitViews<T extends Moving> = ReturnType<typeof createUnitViews<T>>;

// Models face -X after glTF import, so the heading is measured from -X.
export function headingOf(directionX: number, directionZ: number) {
    return Math.atan2(directionZ, -directionX);
}

function isMoving(unit: Moving) {
    return unit.velocityX !== 0 || unit.velocityZ !== 0;
}

function play(view: UnitView, clip: BakedClip | undefined, looping: boolean, speed: number, randomStart: boolean) {
    view.clip = clip;
    if (!clip) {
        return;
    }

    view.clipTime = randomStart ? Math.random() * clip.duration : 0;
    view.clipSpeed = speed;
    view.looping = looping;
    view.manager.setAnimationParameters(clip.start, clip.start + clip.frames - 1, 0, BAKE_FPS);
    pose(view);
}

function loop(view: UnitView, moving: boolean) {
    const clip = (moving ? view.clips.walk : view.clips.stand) ?? view.clips.walk;
    if (!clip || (view.clip === clip && view.looping)) {
        return;
    }

    play(view, clip, true, 1, true);
}

function advanceClip(view: UnitView, deltaTime: number) {
    if (!view.clip) {
        return;
    }

    view.clipTime += deltaTime * view.clipSpeed;
    pose(view);
}

function pose(view: UnitView) {
    const clip = view.clip!;
    const time = clipTimeOf(view, clip);
    view.manager.time = time;

    const { morphTargets } = view;
    if (morphTargets.length === 0) {
        return;
    }

    const frame = Math.min(clip.frames - 1, Math.floor(time * BAKE_FPS));
    const weights = frame * morphTargets.length;
    morphTargets.forEach((target, index) => {
        const weight = clip.weights[weights + index]!;
        if (target.influence !== weight) {
            target.influence = weight;
        }
    });
}

function clipTimeOf(view: UnitView, clip: BakedClip) {
    if (!view.looping) {
        return Math.min(view.clipTime, (clip.frames - 0.5) / BAKE_FPS);
    }

    const span = (clip.frames - 1) / BAKE_FPS;

    return span > 0 ? view.clipTime % span : 0;
}

function fadeFlash(view: UnitView, deltaTime: number) {
    if (view.flashFor <= 0) {
        return;
    }

    view.flashFor = Math.max(0, view.flashFor - deltaTime);
    for (const mesh of view.meshes) {
        mesh.overlayAlpha = (FLASH_ALPHA * view.flashFor) / FLASH_TIME;
        mesh.renderOverlay = view.flashFor > 0;
    }
}

function footprintOf(container: AssetContainer, meshes: AbstractMesh[], scale: number) {
    let footprint = footprints.get(container);
    if (footprint === undefined) {
        footprint = measureFootprint(meshes) / scale;
        footprints.set(container, footprint);
    }

    return footprint * scale;
}

function measureFootprint(meshes: AbstractMesh[]) {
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

    return ((maxX - minX + maxZ - minZ) / 2) * FOOTPRINT_SHARE;
}

function instantiateUnit(container: AssetContainer, parent: TransformNode) {
    const entry = container.instantiateModelsToScene((name) => name, false, { doNotInstantiate: true });
    for (const root of entry.rootNodes) {
        root.parent = parent;
        hideHeroGlow(root);
    }
    const meshes = entry.rootNodes.flatMap((root) => root.getChildMeshes(false, (node) => node.isEnabled(false)));
    for (const mesh of meshes) {
        mesh.isPickable = false;
    }
    for (const { morphTargetManager } of meshes) {
        if (morphTargetManager) {
            morphTargetManager.numMaxInfluencers = morphTargetManager.numTargets;
        }
    }
    for (const group of entry.animationGroups) {
        group.stop();
    }

    return { entry, meshes };
}

function hideHeroGlow(root: Node) {
    for (const glow of root.getChildMeshes(false, (node) => node.name.startsWith('HeroGlow'))) {
        glow.setEnabled(false);
    }
}

export function findClips(entry: InstantiatedEntries): ClipSet<AnimationGroup> {
    const named = entry.animationGroups.map((group) => ({
        group,
        name: group.name.toLowerCase().replaceAll(/[\s-]/g, ''),
    }));

    function find(pattern: RegExp) {
        return named.filter((clip) => pattern.test(clip.name)).map((clip) => clip.group);
    }

    return {
        walk: find(/^walk$/)[0],
        stand: find(/^stand1?$/)[0],
        death: find(/^death$/)[0],
        attacks: find(/^attack\d*$/),
    };
}
