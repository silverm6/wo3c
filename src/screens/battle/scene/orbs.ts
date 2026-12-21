import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Lerp } from '@babylonjs/core/Maths/math.scalar.functions';
import { ORB_POP_TIME } from '../../../rulebook/rules';
import type { Orb } from '../../../sim/entities';

export const ORB_COLORS = { xp: new Color3(0.35, 0.85, 1), chest: new Color3(1, 0.8, 0.25) };
export const ORB_Y = 0.35;

export function orbPose(orb: Orb, interpolation: number) {
    const popHeight = 1.2;

    const popProgress = Math.min(1, orb.age / ORB_POP_TIME);

    return {
        x: Lerp(orb.previousX, orb.x, interpolation),
        y: ORB_Y + Math.sin(popProgress * Math.PI) * popHeight,
        z: Lerp(orb.previousZ, orb.z, interpolation),
        growScale: 0.4 + 0.6 * popProgress,
        popProgress,
    };
}
