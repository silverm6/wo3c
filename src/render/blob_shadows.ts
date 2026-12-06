import { Material } from '@babylonjs/core/Materials/material';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Clamp } from '@babylonjs/core/Maths/math.scalar.functions';
import { createInstanceBatch } from './instance_batch';
import { AFTERNOON, type Daylight } from './lighting';
import { createRadialTexture } from './materials';
import { TERRAIN_ALPHA_INDEX } from './terrain';

export type BlobShadows = ReturnType<typeof createBlobShadows>;

export function createBlobShadows(root: TransformNode) {
    const texturePixels = 64;
    const groundLift = 0.02;
    const baseOpacity = 0.7;
    const sunStretch = 1.3;
    const sunShift = 0.35;
    const heightShift = 0.3;
    const heightShrink = 0.12;
    const heightFade = 0.25;
    const shadowColor = Color3.Black();
    const lengthScaleRange = { min: 0.6, max: 2.4 };
    const afternoonHorizontal = Math.hypot(AFTERNOON.sunDirection.x, AFTERNOON.sunDirection.z);
    const afternoonSlope = shadowSlope(afternoonHorizontal, AFTERNOON.sunDirection.y);

    const scene = root.getScene();
    const texture = createRadialTexture('blob-shadow', scene, texturePixels, [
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

    // Shadows point away from the sun and get longer as the sun gets lower.
    function followSun(daylight: Daylight) {
        const { sunDirection } = daylight;
        const horizontal = Math.hypot(sunDirection.x, sunDirection.z);
        const safeHorizontal = Math.max(horizontal, Number.EPSILON);
        sunX = sunDirection.x / safeHorizontal;
        sunZ = sunDirection.z / safeHorizontal;

        const slope = shadowSlope(horizontal, sunDirection.y) / afternoonSlope;
        lengthScale = Clamp(slope, lengthScaleRange.min, lengthScaleRange.max);

        opacityScale = daylight.shadowOpacity;
    }

    // Bigger and higher units throw their shadow further from themselves, more so when the sun is low, and the shadow
    // is stretched in the sun's direction. Higher units get a narrower, fainter shadow.
    function add(x: number, groundY: number, z: number, radius: number, height: number, opacity: number) {
        const sunOffset = (radius * sunShift + height * heightShift) * lengthScale;
        const width = (2 * radius) / (1 + height * heightShrink);
        const stretch = 1 + (sunStretch - 1) * lengthScale;
        batch.add(
            x + sunX * sunOffset,
            groundY + groundLift,
            z + sunZ * sunOffset,
            width,
            1,
            width * stretch,
            shadowColor,
            (baseOpacity * opacity * opacityScale) / (1 + height * heightFade),
            sunX,
            sunZ,
        );
    }

    return { followSun, add, clear: batch.clear, flush: batch.flush };
}

function shadowSlope(horizontal: number, vertical: number) {
    return horizontal / Math.max(Math.abs(vertical), Number.EPSILON);
}
