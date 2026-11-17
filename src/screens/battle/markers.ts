import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { Scene } from '@babylonjs/core/scene';
import { CAMERA_PITCH } from '@/screens/battle/battlefield';
import { SIM_DT } from '@/engine/loop';
import { createInstanceBatch } from '@/render/instance_batch';
import { createMissiles } from '@/render/missiles';
import { FLY_HEIGHT, ORB_POP_TIME } from '@/rulebook/rules';
import { definitionOf, type Unit } from '@/sim/entities';
import type { Game } from '@/sim/game';

const WHITE = Color3.White();
const BAR_BORDER = Color3.Black();
const BAR_BACK = new Color3(0.16, 0.05, 0.04);
const BAR_BORDER_SIZE = 0.03;
const BAR_HEIGHT = 0.12;
const BAR_MIN_WIDTH = 0.7;
const BAR_BASE_Y = 0.8;
const BAR_Y_PER_RADIUS = 2.2;
const BAR_FILL_LIFT = 0.03;
const SHOT_Y = 1;
const ENEMY_SHOT = new Color3(1, 0.6, 0.6);
export const ORB_COLORS = { xp: new Color3(0.35, 0.85, 1), chest: new Color3(1, 0.8, 0.25) };
export const ORB_Y = 0.35;
const ORB_SIZES = { xp: 0.28, chest: 0.6 };
const ORB_POP_HEIGHT = 1.2;

export function createMarkers(scene: Scene) {
    const flat = new StandardMaterial('marker-flat', scene);
    flat.disableLighting = true;
    flat.emissiveColor = WHITE;
    flat.backFaceCulling = false;

    function batch(mesh: Mesh, tilt = 0) {
        mesh.material = flat;
        mesh.isPickable = false;

        return createInstanceBatch(mesh, tilt);
    }

    const bars = batch(CreatePlane('health-bars', { size: 1 }, scene), CAMERA_PITCH);
    const orbs = batch(CreateSphere('orbs', { diameter: 1, segments: 8 }, scene));
    const missiles = createMissiles(scene);
    const batches = [bars, orbs];
    const fillLiftY = Math.sin(CAMERA_PITCH) * BAR_FILL_LIFT;
    const fillLiftZ = -Math.cos(CAMERA_PITCH) * BAR_FILL_LIFT;

    const fillColor = new Color3();

    function addBar(unit: Unit, x: number, z: number) {
        const { hp, radius, flying } = unit.stats;
        const width = Math.max(BAR_MIN_WIDTH, radius * 2);
        const health = Math.max(0, unit.hp / hp);
        const filled = health * width;
        const y = (flying ? FLY_HEIGHT : 0) + BAR_BASE_Y + radius * BAR_Y_PER_RADIUS;
        fillColor.set(Math.min(1, 2 - 2 * health), Math.min(1, 2 * health), 0);
        bars.add(x, y, z, width + BAR_BORDER_SIZE * 2, BAR_HEIGHT + BAR_BORDER_SIZE * 2, 1, BAR_BORDER);
        bars.add(x, y + fillLiftY, z + fillLiftZ, width, BAR_HEIGHT, 1, BAR_BACK);
        bars.add(x - (width - filled) / 2, y + fillLiftY * 2, z + fillLiftZ * 2, filled, BAR_HEIGHT, 1, fillColor);
    }

    function sync(game: Game, alpha: number) {
        bars.clear();
        orbs.clear();
        missiles.clear();

        for (const group of [game.squad, game.enemies]) {
            for (const unit of group) {
                if (unit.hp <= 0) {
                    continue;
                }

                const x = unit.previousX + (unit.x - unit.previousX) * alpha;
                const z = unit.previousZ + (unit.z - unit.previousZ) * alpha;
                if (unit.hp < unit.stats.hp) {
                    addBar(unit, x, z);
                }
            }
        }

        const time = game.time + alpha * SIM_DT;
        for (const shot of game.projectiles) {
            const length = Math.hypot(shot.velocityX, shot.velocityZ);
            const speed = length === 0 ? 1 : length;
            missiles.add(
                definitionOf(shot.source).weapon,
                shot.previousX + (shot.x - shot.previousX) * alpha,
                SHOT_Y,
                shot.previousZ + (shot.z - shot.previousZ) * alpha,
                shot.velocityX / speed,
                shot.velocityZ / speed,
                time,
                shot.source.kind === 'squad' ? WHITE : ENEMY_SHOT,
            );
        }

        for (const orb of game.orbs) {
            const pop = Math.min(1, orb.age / ORB_POP_TIME);
            const size = ORB_SIZES[orb.kind] * (0.4 + 0.6 * pop);
            const x = orb.previousX + (orb.x - orb.previousX) * alpha;
            const y = ORB_Y + Math.sin(pop * Math.PI) * ORB_POP_HEIGHT;
            const z = orb.previousZ + (orb.z - orb.previousZ) * alpha;
            orbs.add(x, y, z, size, size, size, ORB_COLORS[orb.kind]);
        }

        bars.flush();
        orbs.flush();
        missiles.flush();
    }

    function prime(y: number, z: number) {
        for (const group of batches) {
            group.clear();
            group.add(0, y, z, 1, 1, 1, WHITE);
            group.flush();
        }
        missiles.prime(y, z);
    }

    function clear() {
        for (const group of batches) {
            group.clear();
            group.flush();
        }
        missiles.clear();
        missiles.flush();
    }

    return { sync, prime, clear };
}
