import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { Scene } from '@babylonjs/core/scene';

export const SUN_DIRECTION = { x: -0.7, y: -0.45, z: 0.55 };

export function createLighting(scene: Scene) {
    const up = new Vector3(0, 1, 0);
    const ambient = new HemisphericLight('ambient', up, scene);
    ambient.intensity = 0.55;
    ambient.diffuse = new Color3(0.55, 0.6, 0.8);
    ambient.groundColor = new Color3(0.25, 0.15, 0.1);

    const sunDirection = new Vector3(SUN_DIRECTION.x, SUN_DIRECTION.y, SUN_DIRECTION.z);
    const sun = new DirectionalLight('sun', sunDirection, scene);
    sun.intensity = 1.6;
    sun.diffuse = new Color3(1, 0.78, 0.55);

    function setEnabled(enabled: boolean) {
        ambient.setEnabled(enabled);
        sun.setEnabled(enabled);
    }

    function dispose() {
        sun.dispose();
        ambient.dispose();
    }

    return { setEnabled, dispose };
}
