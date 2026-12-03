import { Material } from '@babylonjs/core/Materials/material';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder';
import type { Scene } from '@babylonjs/core/scene';
import { createInstanceBatch } from './instance_batch';
import { SUN_DIRECTION } from './lighting';
import { TERRAIN_ALPHA_INDEX } from './terrain';

const TEXTURE_PIXELS = 64;
const GROUND_LIFT = 0.02;
const BASE_OPACITY = 0.7;
const SUN_STRETCH = 1.3;
const SUN_SHIFT = 0.35;
const HEIGHT_SHIFT = 0.3;
const HEIGHT_SHRINK = 0.12;
const HEIGHT_FADE = 0.25;
const SHADOW_COLOR = Color3.Black();
const SUN_LENGTH = Math.hypot(SUN_DIRECTION.x, SUN_DIRECTION.z);
const SUN_X = SUN_DIRECTION.x / SUN_LENGTH;
const SUN_Z = SUN_DIRECTION.z / SUN_LENGTH;

export function createBlobShadows(scene: Scene) {
    const texture = createBlobTexture(scene);
    const material = new StandardMaterial('blob-shadows', scene);
    material.disableLighting = true;
    material.diffuseColor = Color3.Black();
    material.specularColor = Color3.Black();
    material.opacityTexture = texture;
    material.transparencyMode = Material.MATERIAL_ALPHABLEND;
    material.disableDepthWrite = true;

    const mesh = CreateGround('blob-shadows', { width: 1, height: 1 }, scene);
    mesh.material = material;
    mesh.isPickable = false;
    mesh.alphaIndex = TERRAIN_ALPHA_INDEX + 1;

    const batch = createInstanceBatch(mesh);

    function add(x: number, z: number, radius: number, height: number, opacity: number) {
        const sunOffset = radius * SUN_SHIFT + height * HEIGHT_SHIFT;
        const width = (2 * radius) / (1 + height * HEIGHT_SHRINK);
        batch.addFacing(
            x + SUN_X * sunOffset,
            GROUND_LIFT,
            z + SUN_Z * sunOffset,
            width,
            1,
            width * SUN_STRETCH,
            SUN_X,
            SUN_Z,
            SHADOW_COLOR,
            (BASE_OPACITY * opacity) / (1 + height * HEIGHT_FADE),
        );
    }

    function dispose() {
        mesh.dispose();
        material.dispose();
        texture.dispose();
    }

    return { add, clear: batch.clear, flush: batch.flush, dispose };
}

export type BlobShadows = ReturnType<typeof createBlobShadows>;

function createBlobTexture(scene: Scene) {
    const texture = new DynamicTexture('blob-shadow', TEXTURE_PIXELS, scene, true);
    const context = texture.getContext();
    const half = TEXTURE_PIXELS / 2;
    const gradient = context.createRadialGradient(half, half, 0, half, half, half);
    gradient.addColorStop(0, 'rgba(0, 0, 0, 1)');
    gradient.addColorStop(0.45, 'rgba(0, 0, 0, 0.75)');
    gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
    context.fillStyle = gradient;
    context.fillRect(0, 0, TEXTURE_PIXELS, TEXTURE_PIXELS);
    texture.hasAlpha = true;
    texture.update();

    return texture;
}
