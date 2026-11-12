import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { Scene } from '@babylonjs/core/scene';
import { CAMERA_PITCH } from '@/screens/battle/battlefield';
import { createInstanceBatch } from '@/render/instance_batch';
import { FLY_HEIGHT } from '@/rulebook/rules';
import type { Unit } from '@/sim/entities';
import type { Game } from '@/sim/game';

const WHITE = Color3.White();
const BAR_BACK = new Color3(0.05, 0.04, 0.04);
const SQUAD_BAR = new Color3(0.3, 0.9, 0.35);
const ENEMY_BAR = new Color3(0.9, 0.22, 0.18);
const BAR_HEIGHT = 0.12;
const BAR_MIN_WIDTH = 0.7;
const BAR_BASE_Y = 0.8;
const BAR_Y_PER_RADIUS = 2.2;
const BAR_FILL_LIFT = 0.03;
const SQUAD_SHOT = new Color3(1, 0.9, 0.5);
const ENEMY_SHOT = new Color3(1, 0.35, 0.75);
const SHOT_SIZE = 0.22;
const SPLASH_SHOT_SIZE = 0.4;
const SHOT_Y = 1;
const XP_ORB = new Color3(0.35, 0.85, 1);
const CHEST_ORB = new Color3(1, 0.8, 0.25);
const XP_ORB_SIZE = 0.28;
const CHEST_ORB_SIZE = 0.6;
const ORB_Y = 0.35;

export function createMarkers(scene: Scene) {
    const flat = new StandardMaterial('marker-flat', scene);
    flat.disableLighting = true;
    flat.emissiveColor = WHITE;
    flat.backFaceCulling = false;

    const meshes: Mesh[] = [];

    function batch(mesh: Mesh, tilt = 0) {
        mesh.material = flat;
        mesh.isPickable = false;
        meshes.push(mesh);

        return createInstanceBatch(mesh, tilt);
    }

    const bars = batch(CreatePlane('health-bars', { size: 1 }, scene), CAMERA_PITCH);
    const shots = batch(CreateSphere('projectiles', { diameter: 1, segments: 6 }, scene));
    const orbs = batch(CreateSphere('orbs', { diameter: 1, segments: 8 }, scene));
    const fillLiftY = Math.sin(CAMERA_PITCH) * BAR_FILL_LIFT;
    const fillLiftZ = -Math.cos(CAMERA_PITCH) * BAR_FILL_LIFT;

    function addBar(unit: Unit, x: number, z: number) {
        const { hp, radius, flying } = unit.stats;
        const width = Math.max(BAR_MIN_WIDTH, radius * 2);
        const filled = (unit.hp / hp) * width;
        const y = (flying ? FLY_HEIGHT : 0) + BAR_BASE_Y + radius * BAR_Y_PER_RADIUS;
        bars.add(x, y, z, width, BAR_HEIGHT, 1, BAR_BACK);
        bars.add(
            x - (width - filled) / 2,
            y + fillLiftY,
            z + fillLiftZ,
            filled,
            BAR_HEIGHT,
            1,
            unit.kind === 'squad' ? SQUAD_BAR : ENEMY_BAR,
        );
    }

    function sync(game: Game, alpha: number) {
        bars.clear();
        shots.clear();
        orbs.clear();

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

        for (const shot of game.projectiles) {
            const size = shot.source.stats.splash > 0 ? SPLASH_SHOT_SIZE : SHOT_SIZE;
            shots.add(
                shot.previousX + (shot.x - shot.previousX) * alpha,
                SHOT_Y,
                shot.previousZ + (shot.z - shot.previousZ) * alpha,
                size,
                size,
                size,
                shot.source.kind === 'squad' ? SQUAD_SHOT : ENEMY_SHOT,
            );
        }

        for (const orb of game.orbs) {
            const chest = orb.kind === 'chest';
            const size = chest ? CHEST_ORB_SIZE : XP_ORB_SIZE;
            const z = orb.previousZ + (orb.z - orb.previousZ) * alpha;
            orbs.add(orb.x, ORB_Y, z, size, size, size, chest ? CHEST_ORB : XP_ORB);
        }

        bars.flush();
        shots.flush();
        orbs.flush();
    }

    function dispose() {
        for (const mesh of meshes) {
            mesh.dispose();
        }
        flat.dispose();
    }

    return { sync, dispose };
}
