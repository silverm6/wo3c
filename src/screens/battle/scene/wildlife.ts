import { Clamp } from '@babylonjs/core/Maths/math.scalar.functions';
import type { BlobShadows } from '../../../render/blob_shadows';
import type { UnitCrowd } from '../../../render/unit_crowd';
import type { ModelContainers } from '../../../render/unit_loader';
import { createUnitViews } from '../../../render/unit_views';
import type { ModelId } from '../../../rulebook/models';
import type { MovingEntity } from '../../../sim/entities';
import { createRng } from '../../../sim/rng';

interface Rat extends MovingEntity {
    targetX: number;
    targetZ: number;
    restTimeLeft: number;
}

export const WILDLIFE_MODELS: ModelId[] = ['rat', 'bird_flock'];

export function createWildlife(
    crowd: UnitCrowd,
    shadows: BlobShadows,
    containers: ModelContainers,
    groundHeightAt: (x: number, z: number) => number,
) {
    const flockCenter = { x: -4.5, z: 2.5 };
    const flockCenterInModel = { x: -4.1, z: -0.33 };
    const flockScale = 0.8;
    const flockAltitude = 1;
    const flockX = flockCenter.x - flockCenterInModel.x * flockScale;
    const flockZ = flockCenter.z - flockCenterInModel.z * flockScale;
    const ratMinX = 5.6;
    const ratMaxX = 9.5;
    const ratMinZ = -2;
    const ratMaxZ = 16;
    const ratSpeed = 1.8;
    const ratWander = 3;
    const ratRest = { min: 1.5, max: 5 };

    const seed = Date.now();
    const rng = createRng(seed);
    const views = createUnitViews<MovingEntity>(crowd, shadows, groundHeightAt);

    const flock: MovingEntity = {
        x: flockX,
        z: flockZ,
        previousX: flockX,
        previousZ: flockZ,
        velocityX: 0,
        velocityZ: 0,
    };
    const rat: Rat = {
        x: 0,
        z: 0,
        previousX: 0,
        previousZ: 0,
        velocityX: 0,
        velocityZ: 0,
        targetX: 0,
        targetZ: 0,
        restTimeLeft: 0,
    };

    function spawn() {
        const flockContainer = containers.bird_flock!;
        views.addUnit(flock, flockContainer, {
            scale: flockScale,
            flyHeight: flockAltitude - groundHeightAt(flockX, flockZ),
            castsShadow: false,
            travelsFarFromOrigin: true,
        });

        rat.x = rng.float(ratMinX, ratMaxX);
        rat.z = rng.float(ratMinZ, ratMaxZ);
        rat.previousX = rat.x;
        rat.previousZ = rat.z;
        rat.velocityX = 0;
        rat.velocityZ = 0;
        rat.restTimeLeft = rng.float(0, ratRest.max);
        const ratContainer = containers.rat!;
        views.addUnit(rat, ratContainer, { heading: rng.float(0, 2 * Math.PI) });
    }

    function tick(secondsSinceLastUpdate: number) {
        rat.previousX = rat.x;
        rat.previousZ = rat.z;

        steer(secondsSinceLastUpdate);

        rat.x += rat.velocityX * secondsSinceLastUpdate;
        rat.z += rat.velocityZ * secondsSinceLastUpdate;
    }

    // The rat rests for a few seconds, then walks to a random nearby point inside its area, and repeats.
    function steer(secondsSinceLastUpdate: number) {
        if (rat.restTimeLeft > 0) {
            rat.restTimeLeft -= secondsSinceLastUpdate;
            if (rat.restTimeLeft <= 0) {
                pickTarget();
            }
            return;
        }

        const deltaX = rat.targetX - rat.x;
        const deltaZ = rat.targetZ - rat.z;
        const distance = Math.hypot(deltaX, deltaZ);
        if (distance <= ratSpeed * secondsSinceLastUpdate) {
            rat.x = rat.targetX;
            rat.z = rat.targetZ;
            rat.velocityX = 0;
            rat.velocityZ = 0;
            rat.restTimeLeft = rng.float(ratRest.min, ratRest.max);
            return;
        }

        rat.velocityX = (deltaX / distance) * ratSpeed;
        rat.velocityZ = (deltaZ / distance) * ratSpeed;
    }

    function pickTarget() {
        const wanderX = rat.x + rng.float(-ratWander, ratWander);
        const wanderZ = rat.z + rng.float(-ratWander, ratWander);
        rat.targetX = Clamp(wanderX, ratMinX, ratMaxX);
        rat.targetZ = Clamp(wanderZ, ratMinZ, ratMaxZ);
    }

    return { spawn, tick, update: views.update, clear: views.clear };
}
