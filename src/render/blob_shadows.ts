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
    const afternoonSlope = shadowSlope(AFTERNOON);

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

    // Shadows point along the sun's horizontal direction. Their length scales with how low the sun is compared to the
    // afternoon sun, between 0.6 and 2.4 times.
    function followSun(daylight: Daylight) {
        const { sunDirection } = daylight;
        const horizontal = Math.max(Math.hypot(sunDirection.x, sunDirection.z), Number.EPSILON);
        sunX = sunDirection.x / horizontal;
        sunZ = sunDirection.z / horizontal;

        const slope = shadowSlope(daylight) / afternoonSlope;
        lengthScale = Math.min(lengthScaleRange.max, Math.max(lengthScaleRange.min, slope));

        opacityScale = daylight.shadowOpacity;
    }

    // Bigger and higher units throw their shadow further in the sun's direction, more so when the sun is low, and the
    // shadow is stretched up to 1.3 times along that direction. Higher units get a narrower, fainter shadow.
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

function shadowSlope({ sunDirection }: Daylight) {
    return Math.hypot(sunDirection.x, sunDirection.z) / Math.max(Math.abs(sunDirection.y), Number.EPSILON);
}
