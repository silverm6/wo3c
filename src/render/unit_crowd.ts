import '@babylonjs/core/Animations/animatable';
import type { AnimationGroup } from '@babylonjs/core/Animations/animationGroup';
import type { AssetContainer, InstantiatedEntries } from '@babylonjs/core/assetContainer';
import { BakedVertexAnimationManager } from '@babylonjs/core/BakedVertexAnimation/bakedVertexAnimationManager';
import { Material } from '@babylonjs/core/Materials/material';
import type { Color3 } from '@babylonjs/core/Maths/math.color';
import { Frustum } from '@babylonjs/core/Maths/math.frustum';
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Scene } from '@babylonjs/core/scene';
import { bakeAnimations, type BakedClip, type ClipSet } from './animation_bake';
import { ensureFlashPlugin, FLASH_KIND } from './flash_plugin';
import { writeInstanceMatrix } from './instance_batch';
import { createInstanceBuffers, MATRIX_SIZE, VECTOR_SIZE } from './instance_buffers';

export type UnitCrowd = ReturnType<typeof createUnitCrowd>;

export interface CrowdModel {
    clips: ClipSet<BakedClip>;
    shadowSize: number;
    parts: { [meshIndex: number]: CrowdPart };
    height: number;
    reach: number;
}

export interface CrowdPose {
    x: number;
    y: number;
    z: number;
    heading: number;
    scale: number;
    clip: BakedClip;
    frame: number;
    flashColor: Color3;
    flashStrength: number;
}

type CrowdPart = ReturnType<typeof createInstanceBuffers>;

const IMPORT_MIRROR = Matrix.Scaling(-1, 1, 1);
const FRAME_KIND = 'bakedVertexAnimationSettingsInstanced';

// Draws all units of a type together instead of one by one, so the cost barely grows with the number of units. Each body
// part of a model is a single mesh with a list of the units showing it, and Babylon draws the mesh once for the whole
// list. The lists are rebuilt every frame: beginFrame empties them, add puts a unit in the list of each part it shows,
// and endFrame sends them to the graphics card. Babylon can't skip single units in a list, so callers check isOnScreen
// before adding one.
export function createUnitCrowd(scene: Scene) {
    const models = new Map<AssetContainer, CrowdModel>();
    const frustumPlanes = Frustum.GetPlanes(Matrix.IdentityReadOnly);
    const center = new Vector3();

    function modelOf(container: AssetContainer) {
        return models.get(container) ?? addModel(container);
    }

    function addModel(container: AssetContainer) {
        const model = createCrowdModel(scene, container);
        models.set(container, model);

        return model;
    }

    function prepare(containers: AssetContainer[]) {
        for (const container of containers) {
            modelOf(container);
        }
    }

    function beginFrame() {
        for (const { parts } of models.values()) {
            for (const part of Object.values(parts)) {
                part.clear();
            }
        }

        const camera = scene.activeCamera!;
        camera.getViewMatrix();
        camera.getProjectionMatrix();
        const transformation = camera.getTransformationMatrix();
        Frustum.GetPlanesToRef(transformation, frustumPlanes);
    }

    function isOnScreen(model: CrowdModel, x: number, y: number, z: number, scale: number) {
        const reach = model.reach * scale;
        center.set(x, y + (model.height * scale) / 2, z);

        return frustumPlanes.every((plane) => plane.dotCoordinate(center) > -reach);
    }

    function add({ parts }: CrowdModel, pose: CrowdPose) {
        const { clip, frame } = pose;
        for (const meshIndex of clip.shownParts[frame]!) {
            addToPart(parts[meshIndex]!, pose);
        }
    }

    function endFrame() {
        for (const { parts } of models.values()) {
            for (const part of Object.values(parts)) {
                part.flush();
            }
        }
    }

    function warmUp(containers: AssetContainer[], z: number, flashColor: Color3) {
        beginFrame();
        for (const container of containers) {
            const { clips, parts } = modelOf(container);
            for (const part of Object.values(parts)) {
                addToPart(part, {
                    x: 0,
                    y: 0,
                    z,
                    heading: 0,
                    scale: 1,
                    clip: clips.walk,
                    frame: 0,
                    flashColor,
                    flashStrength: 1,
                });
            }
        }
        endFrame();
    }

    return { modelOf, prepare, beginFrame, isOnScreen, add, endFrame, warmUp };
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

function addToPart(part: CrowdPart, pose: CrowdPose) {
    const { x, y, z, heading, scale, clip, frame, flashColor, flashStrength } = pose;
    const mirroredX = -x;
    const mirroredFacingX = -Math.sin(heading);
    const instance = part.addInstance();
    writeInstanceMatrix(
        part.matrices,
        instance * MATRIX_SIZE,
        mirroredX,
        y,
        z,
        scale,
        scale,
        scale,
        mirroredFacingX,
        Math.cos(heading),
    );

    const [frames, flashes] = part.vectors as [Float32Array, Float32Array];
    const offset = instance * VECTOR_SIZE;
    frames[offset] = clip.startFrame + frame;
    frames[offset + 1] = clip.startFrame + frame;

    flashes[offset] = flashColor.r;
    flashes[offset + 1] = flashColor.g;
    flashes[offset + 2] = flashColor.b;
    flashes[offset + 3] = flashStrength;
}

function createCrowdModel(scene: Scene, container: AssetContainer): CrowdModel {
    const rootNode = new TransformNode('unit', scene);
    const { instance, meshes } = instantiateUnit(container, rootNode);
    const skinned = meshes.find((mesh) => mesh.skeleton !== null)!;
    const animationGroups = findClips(instance);
    const { texture, clips } = bakeAnimations(scene, skinned.skeleton!, skinned, meshes, animationGroups);
    const { min, max } = rootNode.getHierarchyBoundingVectors(true, (mesh) => mesh.isEnabled(false));

    const vertexAnimationManager = new BakedVertexAnimationManager(scene);
    vertexAnimationManager.texture = texture;

    const parts: { [meshIndex: number]: CrowdPart } = {};
    for (const meshIndex of partsEverShown(clips)) {
        const mesh = meshes[meshIndex]!;
        detachPart(mesh);
        mesh.bakedVertexAnimationManager = vertexAnimationManager;
        parts[meshIndex] = createInstanceBuffers(mesh, [FRAME_KIND, FLASH_KIND]);
    }

    for (const skeleton of instance.skeletons) {
        for (const bone of skeleton.bones) {
            bone.linkTransformNode(null);
        }
    }
    for (const group of instance.animationGroups) {
        group.dispose();
    }
    rootNode.dispose();

    return { clips, shadowSize: shadowSizeOf(min, max), parts, height: max.y, reach: reachOf(min, max) };
}

function instantiateUnit(container: AssetContainer, parent: TransformNode) {
    const instance = container.instantiateModelsToScene((name) => name, false, { doNotInstantiate: true });
    const meshes: Mesh[] = [];
    for (const root of instance.rootNodes) {
        root.parent = parent;
        for (const mesh of root.getChildMeshes(false)) {
            if (mesh.name.startsWith('HeroGlow')) {
                mesh.setEnabled(false);
            } else if (mesh instanceof Mesh && mesh.isEnabled(false)) {
                meshes.push(mesh);
            }
        }
    }

    for (const group of instance.animationGroups) {
        group.stop();
    }

    return { instance, meshes };
}

function partsEverShown({ walk, stand, death, attacks }: ClipSet<BakedClip>) {
    const shown = new Set<number>();
    for (const clip of [walk, stand, death, ...attacks]) {
        for (const meshIndex of clip?.shownParts.flat() ?? []) {
            shown.add(meshIndex);
        }
    }

    return shown;
}

function detachPart(mesh: Mesh) {
    const { m: world } = mesh.computeWorldMatrix(true);
    const mirror = IMPORT_MIRROR.asArray();
    const isOnlyMirrored = mirror.every((value, index) => Math.abs(value - world[index]!) < 1e-4);
    if (!isOnlyMirrored) {
        throw new Error(`Part ${mesh.name} has its own position or rotation, which crowds don't support`);
    }

    mesh.parent = null;
    mesh.freezeWorldMatrix(IMPORT_MIRROR);
    mesh.morphTargetManager = null;

    const material = mesh.material!;
    if (material.transparencyMode === Material.MATERIAL_ALPHABLEND) {
        material.transparencyMode = Material.MATERIAL_ALPHATEST;
    }
    ensureFlashPlugin(material);
}

// Based on the model's average width and depth.
function shadowSizeOf(min: Vector3, max: Vector3) {
    const shadowSizeRatio = 0.32;

    return ((max.x - min.x + max.z - min.z) / 2) * shadowSizeRatio;
}

function reachOf(min: Vector3, max: Vector3) {
    const animationRoom = 1.5;
    const width = Math.max(max.x, -min.x, max.z, -min.z);

    return Math.hypot(width, max.y / 2) * animationRoom;
}
