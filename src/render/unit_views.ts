import '@babylonjs/core/Animations/animatable';
import type { AnimationGroup } from '@babylonjs/core/Animations/animationGroup';
import type { AssetContainer, InstantiatedEntries } from '@babylonjs/core/assetContainer';
import type { Color3 } from '@babylonjs/core/Maths/math.color';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import '@babylonjs/core/Rendering/outlineRenderer';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Node } from '@babylonjs/core/node';
import type { Scene } from '@babylonjs/core/scene';
import type { Moving } from '@/sim/entities';
import type { BlobShadows } from '@/render/blob_shadows';
import { removeAt } from '@/util/remove_at';

interface Clips {
    walk: AnimationGroup | undefined;
    stand: AnimationGroup | undefined;
    death: AnimationGroup | undefined;
    attacks: AnimationGroup[];
}

interface UnitView {
    holder: TransformNode;
    entry: InstantiatedEntries;
    meshes: AbstractMesh[];
    clips: Clips;
    footprint: number;
    flashFor: number;
    playing: AnimationGroup | undefined;
    busyFor: number;
    lockedHeading: number | undefined;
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
}

const CORPSE_TIME = 2.5;
const FLASH_TIME = 0.14;
const FLASH_ALPHA = 0.75;
const DISPOSED_PER_FRAME = 2;
const FOOTPRINT_SHARE = 0.32;
const footprints = new WeakMap<AssetContainer, number>();

// Every unit is a full model copy with its own skeleton and animation groups. That costs several
// draw calls and a skeleton update per unit, so it stops scaling somewhere around 100-200 units.
// If crowds get slower than that, bake each unit type's clips into a vertex animation texture
// and draw each type as thin instances (BakedVertexAnimationManager). Only this file changes.
export function createUnitViews<T extends Moving>(scene: Scene, shadows: BlobShadows) {
    const views = new Map<T, UnitView>();
    const corpses: Corpse[] = [];

    function add(unit: T, container: AssetContainer, options: UnitViewOptions = {}) {
        const { flyHeight = 0, scale = 1, heading = 0, lockHeading = false } = options;
        const holder = new TransformNode('unit', scene);
        holder.position.set(unit.x, flyHeight, unit.z);
        holder.rotation.y = heading;
        holder.scaling.setAll(scale);

        const { entry, meshes, clips } = instantiateUnit(container, holder);

        const view: UnitView = {
            holder,
            entry,
            meshes,
            clips,
            footprint: footprintOf(container, meshes, scale),
            flashFor: 0,
            playing: undefined,
            busyFor: 0,
            lockedHeading: lockHeading ? heading : undefined,
        };
        loop(view, isMoving(unit));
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

        view.playing?.stop();
        clip.start(false, clip.getLength() / swing);
        view.playing = clip;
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
            disposeView(view);
            return;
        }

        view.playing?.stop();
        death.start(false);
        view.playing = death;
        const life = Math.min(death.getLength(), CORPSE_TIME);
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
            if (view.busyFor > 0) {
                continue;
            }

            const moving = isMoving(unit);
            if (view.lockedHeading !== undefined) {
                rotation.y = view.lockedHeading;
            } else if (moving) {
                rotation.y = headingOf(unit.velocityX, unit.velocityZ);
            }
            loop(view, moving);
        }

        for (let index = corpses.length - 1; index >= 0; index--) {
            const corpse = corpses[index]!;
            fadeFlash(corpse.view, deltaTime);
            corpse.timeLeft -= deltaTime;
            if (corpse.timeLeft <= 0) {
                disposeView(corpse.view);
                removeAt(corpses, index);
                continue;
            }

            const { position } = corpse.view.holder;
            shadows.add(position.x, position.z, corpse.view.footprint, position.y, corpse.timeLeft / corpse.life);
        }
        shadows.flush();
    }

    function dispose() {
        const retired = [...views.values(), ...corpses.map((corpse) => corpse.view)];
        views.clear();
        corpses.length = 0;
        shadows.clear();
        shadows.flush();
        for (const view of retired) {
            view.playing?.stop();
            view.holder.setEnabled(false);
        }

        const observer = scene.onBeforeRenderObservable.add(() => {
            for (let count = 0; count < DISPOSED_PER_FRAME && retired.length > 0; count++) {
                disposeView(retired.pop()!);
            }
            if (retired.length === 0) {
                scene.onBeforeRenderObservable.remove(observer);
            }
        });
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

function disposeView(view: UnitView) {
    view.entry.dispose();
    view.holder.dispose();
}

export function instantiateUnit(container: AssetContainer, parent: TransformNode) {
    const entry = container.instantiateModelsToScene((name) => name, false, { doNotInstantiate: true });
    for (const root of entry.rootNodes) {
        root.parent = parent;
        hideHeroGlow(root);
    }
    const meshes = entry.rootNodes.flatMap((root) => root.getChildMeshes(false, (node) => node.isEnabled(false)));
    for (const { morphTargetManager } of meshes) {
        if (morphTargetManager) {
            morphTargetManager.numMaxInfluencers = morphTargetManager.numTargets;
        }
    }
    for (const group of entry.animationGroups) {
        group.stop();
    }

    return { entry, meshes, clips: findClips(entry) };
}

function hideHeroGlow(root: Node) {
    for (const glow of root.getChildMeshes(false, (node) => node.name.startsWith('HeroGlow'))) {
        glow.setEnabled(false);
    }
}

function findClips(entry: InstantiatedEntries): Clips {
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

function loop(view: UnitView, moving: boolean) {
    const clip = (moving ? view.clips.walk : view.clips.stand) ?? view.clips.walk;
    if (!clip || view.playing === clip) {
        return;
    }

    view.playing?.stop();
    clip.start(true);
    clip.goToFrame(clip.from + Math.random() * (clip.to - clip.from));
    view.playing = clip;
}
