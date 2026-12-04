import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { Scene } from '@babylonjs/core/scene';
import { lerp } from '../util/math';

export interface Daylight {
    sunColor: Color3;
    sunIntensity: number;
    sunDirection: Vector3;
    ambientColor: Color3;
    ambientGroundColor: Color3;
    ambientIntensity: number;
    shadowOpacity: number;
}

export const AFTERNOON: Daylight = {
    sunColor: new Color3(1, 0.78, 0.55),
    sunIntensity: 1.6,
    sunDirection: new Vector3(-0.7, -0.45, 0.55),
    ambientColor: new Color3(0.55, 0.6, 0.8),
    ambientGroundColor: new Color3(0.25, 0.15, 0.1),
    ambientIntensity: 0.55,
    shadowOpacity: 1,
};

export function copyDaylight(source: Daylight): Daylight {
    return {
        sunColor: source.sunColor.clone(),
        sunIntensity: source.sunIntensity,
        sunDirection: source.sunDirection.clone(),
        ambientColor: source.ambientColor.clone(),
        ambientGroundColor: source.ambientGroundColor.clone(),
        ambientIntensity: source.ambientIntensity,
        shadowOpacity: source.shadowOpacity,
    };
}

export function blendDaylight(from: Daylight, to: Daylight, amount: number, target: Daylight) {
    Color3.LerpToRef(from.sunColor, to.sunColor, amount, target.sunColor);
    Vector3.LerpToRef(from.sunDirection, to.sunDirection, amount, target.sunDirection);
    Color3.LerpToRef(from.ambientColor, to.ambientColor, amount, target.ambientColor);
    Color3.LerpToRef(from.ambientGroundColor, to.ambientGroundColor, amount, target.ambientGroundColor);
    target.sunIntensity = lerp(from.sunIntensity, to.sunIntensity, amount);
    target.ambientIntensity = lerp(from.ambientIntensity, to.ambientIntensity, amount);
    target.shadowOpacity = lerp(from.shadowOpacity, to.shadowOpacity, amount);
}

export function createLighting(scene: Scene) {
    const up = new Vector3(0, 1, 0);
    const ambient = new HemisphericLight('ambient', up, scene);
    const sunDirection = AFTERNOON.sunDirection.clone();
    const sun = new DirectionalLight('sun', sunDirection, scene);

    function apply(daylight: Daylight) {
        ambient.intensity = daylight.ambientIntensity;
        ambient.diffuse.copyFrom(daylight.ambientColor);
        ambient.groundColor.copyFrom(daylight.ambientGroundColor);
        sun.intensity = daylight.sunIntensity;
        sun.diffuse.copyFrom(daylight.sunColor);
        sun.direction.copyFrom(daylight.sunDirection);
    }

    function setEnabled(enabled: boolean) {
        ambient.setEnabled(enabled);
        sun.setEnabled(enabled);
    }

    function dispose() {
        sun.dispose();
        ambient.dispose();
    }

    apply(AFTERNOON);

    return { apply, setEnabled, dispose };
}
