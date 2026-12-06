import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import type { Scene } from '@babylonjs/core/scene';

export const OVERLAY_RENDERING_GROUP = 1;

export function createUnlitMaterial(name: string, scene: Scene, texture: BaseTexture | null = null) {
    const material = new StandardMaterial(name, scene);
    material.disableLighting = true;
    material.emissiveColor = Color3.White();
    material.backFaceCulling = false;
    material.diffuseTexture = texture;

    return material;
}

export function createRadialTexture(name: string, scene: Scene, pixels: number, stops: [number, string][]) {
    const texture = new DynamicTexture(name, pixels, scene, true);
    const context = texture.getContext();
    const half = pixels / 2;
    const gradient = context.createRadialGradient(half, half, 0, half, half, half);

    for (const [offset, color] of stops) {
        gradient.addColorStop(offset, color);
    }

    context.fillStyle = gradient;
    context.fillRect(0, 0, pixels, pixels);

    texture.hasAlpha = true;
    texture.update();

    return texture;
}
