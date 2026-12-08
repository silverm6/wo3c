import { Constants } from '@babylonjs/core/Engines/constants';
import { Material } from '@babylonjs/core/Materials/material';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Clamp } from '@babylonjs/core/Maths/math.scalar.functions';
import { createInstanceBatch } from './instance_batch';
import { createUnlitMaterial, OVERLAY_RENDERING_GROUP } from './materials';
import lightningUrl from '../../assets/effects/lightning.webp?url';

export type LightningArcs = ReturnType<typeof createLightningArcs>;

interface Point {
    x: number;
    z: number;
}

interface Arc {
    fromX: number;
    fromZ: number;
    toX: number;
    toZ: number;
    y: number;
    age: number;
}

export function createLightningArcs(root: TransformNode) {
    const maxWidth = 0.55;
    const minWidth = 0.25;
    const widthPerLength = 0.4;
    const lifetime = 0.3;
    const flickersPerSecond = 24;
    const white = Color3.White();

    const scene = root.getScene();
    const texture = new Texture(lightningUrl, scene);

    const material = createUnlitMaterial('lightning-arcs', scene, texture);
    material.useAlphaFromDiffuseTexture = true;
    material.alphaMode = Constants.ALPHA_ADD;
    material.transparencyMode = Material.MATERIAL_ALPHABLEND;
    material.disableDepthWrite = true;

    const mesh = CreateGround('lightning-arcs', { width: 1, height: 1 }, scene);
    mesh.material = material;
    mesh.renderingGroupId = OVERLAY_RENDERING_GROUP;
    mesh.parent = root;

    const batch = createInstanceBatch(mesh);
    const arcs: Arc[] = [];

    function add(from: Point, to: Point, y: number) {
        arcs.push({ fromX: from.x, fromZ: from.z, toX: to.x, toZ: to.z, y, age: 0 });
    }

    // Longer arcs are drawn wider, within limits. Each arc flickers by flipping back and forth, stays fully visible for
    // the first half of its short life, then fades out.
    function update(secondsSinceLastUpdate: number) {
        batch.clear();

        for (let index = arcs.length - 1; index >= 0; index--) {
            const arc = arcs[index]!;
            arc.age += secondsSinceLastUpdate;
            if (arc.age >= lifetime) {
                arcs.splice(index, 1);
                continue;
            }

            const deltaX = arc.toX - arc.fromX;
            const deltaZ = arc.toZ - arc.fromZ;
            const length = Math.max(Math.hypot(deltaX, deltaZ), Number.EPSILON);
            const width = Clamp(length * widthPerLength, minWidth, maxWidth);
            const flip = Math.floor(arc.age * flickersPerSecond) % 2 === 0 ? 1 : -1;
            batch.add(
                (arc.fromX + arc.toX) / 2,
                arc.y,
                (arc.fromZ + arc.toZ) / 2,
                width * flip,
                1,
                length,
                white,
                Math.min(1, 2 * (1 - arc.age / lifetime)),
                deltaX / length,
                deltaZ / length,
            );
        }

        batch.flush();
    }

    function warmUp(y: number, z: number) {
        batch.clear();
        batch.add(0, y, z, maxWidth, 1, 1, white);
        batch.flush();
    }

    function clear() {
        arcs.length = 0;
    }

    return { add, update, warmUp, clear };
}
