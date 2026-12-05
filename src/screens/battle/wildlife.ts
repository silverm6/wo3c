import type { AssetContainer } from '@babylonjs/core/assetContainer';
import type { BlobShadows } from '../../render/blob_shadows';
import { createUnitViews, type UnitPool } from '../../render/unit_views';
import type { ModelId } from '../../rulebook/models';
import type { MovingEntity } from '../../sim/entities';
import { createRng } from '../../sim/rng';

interface Rat {
    x: number;
    z: number;
    previousX: number;
    previousZ: number;
    velocityX: number;
    velocityZ: number;
    targetX: number;
    targetZ: number;
    restTimeLeft: number;
}

export const WILDLIFE_MODELS: ModelId[] = ['rat', 'bird_flock'];

const FLOCK_CENTER = { x: -4.5, z: 2.5 };
const FLOCK_CENTER_IN_MODEL = { x: -4.1, z: -0.33 };
const FLOCK_SCALE = 0.8;
const FLOCK_ALTITUDE = 1;
const FLOCK_X = FLOCK_CENTER.x - FLOCK_CENTER_IN_MODEL.x * FLOCK_SCALE;
const FLOCK_Z = FLOCK_CENTER.z - FLOCK_CENTER_IN_MODEL.z * FLOCK_SCALE;
const RAT_MIN_X = 5.6;
const RAT_MAX_X = 9.5;
const RAT_MIN_Z = -2;
const RAT_MAX_Z = 16;
const RAT_SPEED = 1.8;
const RAT_WANDER = 3;
const RAT_REST = { min: 1.5, max: 5 };

export function createWildlife(
    pool: UnitPool,
    shadows: BlobShadows,
    containers: Map<ModelId, AssetContainer>,
    groundHeightAt: (x: number, z: number) => number,
) {
    const seed = Date.now();
    const rng = createRng(seed);
    const views = createUnitViews<MovingEntity>(pool, shadows, groundHeightAt);

    const flock: MovingEntity = {
        x: FLOCK_X,
        z: FLOCK_Z,
        previousX: FLOCK_X,
        previousZ: FLOCK_Z,
        velocityX: 0,
        velocityZ: 0,
    };
    const flockContainer = containers.get('bird_flock')!;
    views.addUnit(flock, flockContainer, {
        scale: FLOCK_SCALE,
        flyHeight: FLOCK_ALTITUDE - groundHeightAt(FLOCK_X, FLOCK_Z),
        castsShadow: false,
        travelsFarFromOrigin: true,
    });

    const ratX = rng.float(RAT_MIN_X, RAT_MAX_X);
    const ratZ = rng.float(RAT_MIN_Z, RAT_MAX_Z);
    const rat: Rat = {
        x: ratX,
        z: ratZ,
        previousX: ratX,
        previousZ: ratZ,
        velocityX: 0,
        velocityZ: 0,
        targetX: ratX,
        targetZ: ratZ,
        restTimeLeft: rng.float(0, RAT_REST.max),
    };
    const ratContainer = containers.get('rat')!;
    views.addUnit(rat, ratContainer, { heading: rng.float(0, 2 * Math.PI) });

    function pickTarget() {
        rat.targetX = Math.min(RAT_MAX_X, Math.max(RAT_MIN_X, rat.x + rng.float(-RAT_WANDER, RAT_WANDER)));
        rat.targetZ = Math.min(RAT_MAX_Z, Math.max(RAT_MIN_Z, rat.z + rng.float(-RAT_WANDER, RAT_WANDER)));
    }

    function steer(deltaTime: number) {
        if (rat.restTimeLeft > 0) {
            rat.restTimeLeft -= deltaTime;
            if (rat.restTimeLeft <= 0) {
                pickTarget();
            }
            return;
        }

        const deltaX = rat.targetX - rat.x;
        const deltaZ = rat.targetZ - rat.z;
        const distance = Math.hypot(deltaX, deltaZ);
        if (distance <= RAT_SPEED * deltaTime) {
            rat.x = rat.targetX;
            rat.z = rat.targetZ;
            rat.velocityX = 0;
            rat.velocityZ = 0;
            rat.restTimeLeft = rng.float(RAT_REST.min, RAT_REST.max);
            return;
        }

        rat.velocityX = (deltaX / distance) * RAT_SPEED;
        rat.velocityZ = (deltaZ / distance) * RAT_SPEED;
    }

    function tick(deltaTime: number) {
        rat.previousX = rat.x;
        rat.previousZ = rat.z;
        steer(deltaTime);
        rat.x += rat.velocityX * deltaTime;
        rat.z += rat.velocityZ * deltaTime;
    }

    return { tick, update: views.update, dispose: views.dispose };
}
