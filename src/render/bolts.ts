import { Constants } from '@babylonjs/core/Engines/constants';
import { Material } from '@babylonjs/core/Materials/material';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { createInstanceBatch } from './instance_batch';
import { createUnlitMaterial, OVERLAY_RENDERING_GROUP } from './materials';
import { swapRemove } from '../util/swap_remove';
import boltUrl from '../../assets/effects/lightning.png?url';

interface Point {
    x: number;
    z: number;
}

interface Bolt {
    fromX: number;
    fromZ: number;
    toX: number;
    toZ: number;
    y: number;
    age: number;
}

export type Bolts = ReturnType<typeof createBolts>;

const MAX_WIDTH = 0.55;
const MIN_WIDTH = 0.25;
const WIDTH_PER_LENGTH = 0.4;
const LIFETIME = 0.3;
const FLICKERS_PER_SECOND = 24;
const WHITE = Color3.White();

export function createBolts(root: TransformNode) {
    const scene = root.getScene();
    const texture = new Texture(boltUrl, scene);

    const material = createUnlitMaterial('bolts', scene, texture);
    material.useAlphaFromDiffuseTexture = true;
    material.alphaMode = Constants.ALPHA_ADD;
    material.transparencyMode = Material.MATERIAL_ALPHABLEND;
    material.disableDepthWrite = true;

    const mesh = new Mesh('bolts', scene);
    const vertexData = new VertexData();
    vertexData.positions = [-0.5, 0, -0.5, 0.5, 0, -0.5, 0.5, 0, 0.5, -0.5, 0, 0.5];
    vertexData.uvs = [0, 0, 0, 1, 1, 1, 1, 0];
    vertexData.indices = [0, 1, 2, 0, 2, 3];
    vertexData.applyToMesh(mesh);

    mesh.material = material;
    mesh.renderingGroupId = OVERLAY_RENDERING_GROUP;
    mesh.parent = root;

    const batch = createInstanceBatch(mesh);
    const bolts: Bolt[] = [];

    function add(from: Point, to: Point, y: number) {
        bolts.push({ fromX: from.x, fromZ: from.z, toX: to.x, toZ: to.z, y, age: 0 });
    }

    function update(deltaTime: number) {
        batch.clear();
        for (let index = bolts.length - 1; index >= 0; index--) {
            const bolt = bolts[index]!;
            bolt.age += deltaTime;
            if (bolt.age >= LIFETIME) {
                swapRemove(bolts, index);
                continue;
            }

            const deltaX = bolt.toX - bolt.fromX;
            const deltaZ = bolt.toZ - bolt.fromZ;
            const length = Math.max(Math.hypot(deltaX, deltaZ), Number.EPSILON);
            const width = Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, length * WIDTH_PER_LENGTH));
            const flip = Math.floor(bolt.age * FLICKERS_PER_SECOND) % 2 === 0 ? 1 : -1;
            batch.add(
                (bolt.fromX + bolt.toX) / 2,
                bolt.y,
                (bolt.fromZ + bolt.toZ) / 2,
                width * flip,
                1,
                length,
                WHITE,
                Math.min(1, 2 * (1 - bolt.age / LIFETIME)),
                deltaX / length,
                deltaZ / length,
            );
        }

        batch.flush();
    }

    function warmUp(y: number, z: number) {
        batch.clear();
        batch.add(0, y, z, MAX_WIDTH, 1, 1, WHITE);
        batch.flush();
    }

    function clear() {
        bolts.length = 0;
    }

    return { add, update, warmUp, clear };
}
