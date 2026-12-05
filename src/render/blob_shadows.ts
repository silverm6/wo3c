import { Material } from '@babylonjs/core/Materials/material';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { createInstanceBatch } from './instance_batch';
import { AFTERNOON, type Daylight } from './lighting';
import { createRadialTexture } from './materials';
import { TERRAIN_ALPHA_INDEX } from './terrain';

export type BlobShadows = ReturnType<typeof createBlobShadows>;

const TEXTURE_PIXELS = 64;
const GROUND_LIFT = 0.02;
const BASE_OPACITY = 0.7;
const SUN_STRETCH = 1.3;
const SUN_SHIFT = 0.35;
const HEIGHT_SHIFT = 0.3;
const HEIGHT_SHRINK = 0.12;
const HEIGHT_FADE = 0.25;
const SHADOW_COLOR = Color3.Black();
const LENGTH_SCALE = { min: 0.6, max: 2.4 };

const AFTERNOON_SLOPE = shadowSlope(AFTERNOON);

export function createBlobShadows(root: TransformNode) {
    const scene = root.getScene();
    const texture = createRadialTexture('blob-shadow', scene, TEXTURE_PIXELS, [
        [0, 'rgba(0, 0, 0, 1)'],
        [0.45, 'rgba(0, 0, 0, 0.75)'],
        [1, 'rgba(0, 0, 0, 0)'],
    ]);

    const material = new StandardMaterial('blob-shadows', scene);
    material.disableLighting = true;
    material.diffuseColor = Color3.Black();
    material.specularColor = Color3.Black();
    material.opacityTexture = texture;
    material.transparencyMode = Material.MATERIAL_ALPHABLEND;
    material.disableDepthWrite = true;

    const mesh = CreateGround('blob-shadows', { width: 1, height: 1 }, scene);
    mesh.material = material;
    mesh.alphaIndex = TERRAIN_ALPHA_INDEX + 1;
    mesh.parent = root;

    const batch = createInstanceBatch(mesh);

    let sunX = 0;
    let sunZ = 0;
    let lengthScale = 1;
    let opacityScale = 1;

    followSun(AFTERNOON);

    function followSun(daylight: Daylight) {
        const { sunDirection } = daylight;
        const horizontal = Math.max(Math.hypot(sunDirection.x, sunDirection.z), Number.EPSILON);
        sunX = sunDirection.x / horizontal;
        sunZ = sunDirection.z / horizontal;

        const slope = shadowSlope(daylight) / AFTERNOON_SLOPE;
        lengthScale = Math.min(LENGTH_SCALE.max, Math.max(LENGTH_SCALE.min, slope));

        opacityScale = daylight.shadowOpacity;
    }

    function add(x: number, groundY: number, z: number, radius: number, height: number, opacity: number) {
        const sunOffset = (radius * SUN_SHIFT + height * HEIGHT_SHIFT) * lengthScale;
        const width = (2 * radius) / (1 + height * HEIGHT_SHRINK);
        const stretch = 1 + (SUN_STRETCH - 1) * lengthScale;
        batch.add(
            x + sunX * sunOffset,
            groundY + GROUND_LIFT,
            z + sunZ * sunOffset,
            width,
            1,
            width * stretch,
            SHADOW_COLOR,
            (BASE_OPACITY * opacity * opacityScale) / (1 + height * HEIGHT_FADE),
            sunX,
            sunZ,
        );
    }

    return { followSun, add, clear: batch.clear, flush: batch.flush };
}

function shadowSlope({ sunDirection }: Daylight) {
    return Math.hypot(sunDirection.x, sunDirection.z) / Math.max(Math.abs(sunDirection.y), Number.EPSILON);
}
