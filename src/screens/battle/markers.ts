import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { Scene } from '@babylonjs/core/scene';
import { CAMERA_PITCH } from './battlefield';
import { SIM_DT } from '../../engine/loop';
import { createGemMesh } from '../../render/gem';
import { createInstanceBatch } from '../../render/instance_batch';
import { createMissiles } from '../../render/missiles';
import { FLY_HEIGHT, ORB_POP_TIME } from '../../rulebook/rules';
import { definitionOf, groupMaxHp, type Enemy, type SquadGroup } from '../../sim/entities';
import type { Game } from '../../sim/game';

const WHITE = Color3.White();
const BAR_BACK = Color3.Black();
const BAR_BORDER_SIZE = 0.012;
const BAR_HEIGHT = 0.1;
const BAR_MIN_WIDTH = 0.5;
const BAR_WIDTH_PER_RADIUS = 1.4;
const GROUP_BAR_WIDTH = 0.9;
const BAR_BASE_Y = 0.8;
const BAR_Y_PER_RADIUS = 2.2;
const BAR_FILL_LIFT = 0.03;
const SHOT_Y = 1;
const ENEMY_SHOT = new Color3(1, 0.6, 0.6);
export const ORB_COLORS = { xp: new Color3(0.35, 0.85, 1), chest: new Color3(1, 0.8, 0.25) };
export const ORB_Y = 0.35;
const CHEST_SIZE = 0.6;
const GEM_WIDTH = 0.4;
const GEM_HEIGHT = 0.52;
const GEM_SPIN = 2.5;
const GEM_PHASE_PER_SECOND = 2.4;
const GEM_BOB = 0.05;
const GEM_BOB_SPEED = 4;
const ORB_POP_HEIGHT = 1.2;

function barHeight(radius: number, flying: boolean) {
    return (flying ? FLY_HEIGHT : 0) + BAR_BASE_Y + radius * BAR_Y_PER_RADIUS;
}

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

    const barMesh = CreatePlane('health-bars', { size: 1 }, scene);
    const bars = batch(barMesh, CAMERA_PITCH);
    const chestMesh = CreateSphere('chests', { diameter: 1, segments: 8 }, scene);
    const chests = batch(chestMesh);
    const gemMesh = createGemMesh('gems', ORB_COLORS.xp, scene);
    const gems = createInstanceBatch(gemMesh);
    const missiles = createMissiles(scene);
    const batches = [bars, chests, gems];
    const fillLiftY = Math.sin(CAMERA_PITCH) * BAR_FILL_LIFT;
    const fillLiftZ = -Math.cos(CAMERA_PITCH) * BAR_FILL_LIFT;

    const fillColor = new Color3();

    function addEnemyBar(enemy: Enemy, alpha: number) {
        const { hp, radius, flying } = enemy.stats;
        const x = enemy.previousX + (enemy.x - enemy.previousX) * alpha;
        const z = enemy.previousZ + (enemy.z - enemy.previousZ) * alpha;
        addBar(x, barHeight(radius, flying), z, Math.max(BAR_MIN_WIDTH, radius * BAR_WIDTH_PER_RADIUS), enemy.hp / hp);
    }

    function addGroupBar(group: SquadGroup, alpha: number) {
        let living = 0;
        let x = 0;
        let z = 0;
        for (const member of group.members) {
            if (member.alive) {
                living++;
                x += member.previousX + (member.x - member.previousX) * alpha;
                z += member.previousZ + (member.z - member.previousZ) * alpha;
            }
        }

        const max = groupMaxHp(group);
        if (living === 0 || group.hp >= max) {
            return;
        }

        const { radius, flying } = group.members[0]!.stats;
        addBar(x / living, barHeight(radius, flying), z / living, GROUP_BAR_WIDTH, group.hp / max);
    }

    function addBar(x: number, y: number, z: number, width: number, fraction: number) {
        const health = Math.max(0, fraction);
        const filled = health * width;
        fillColor.set(Math.min(1, 2 - 2 * health), Math.min(1, 2 * health), 0);
        bars.add(x, y, z, width + BAR_BORDER_SIZE * 2, BAR_HEIGHT + BAR_BORDER_SIZE * 2, 1, BAR_BACK);
        bars.add(x - (width - filled) / 2, y + fillLiftY, z + fillLiftZ, filled, BAR_HEIGHT, 1, fillColor);
    }

    function sync(game: Game, alpha: number) {
        bars.clear();
        chests.clear();
        gems.clear();
        missiles.clear();

        for (const enemy of game.enemies) {
            if (enemy.hp > 0 && enemy.hp < enemy.stats.hp) {
                addEnemyBar(enemy, alpha);
            }
        }
        for (const group of game.squadGroups) {
            addGroupBar(group, alpha);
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
            const grow = 0.4 + 0.6 * pop;
            const x = orb.previousX + (orb.x - orb.previousX) * alpha;
            const y = ORB_Y + Math.sin(pop * Math.PI) * ORB_POP_HEIGHT;
            const z = orb.previousZ + (orb.z - orb.previousZ) * alpha;
            if (orb.kind === 'chest') {
                const size = CHEST_SIZE * grow;
                chests.add(x, y, z, size, size, size, ORB_COLORS.chest);
                continue;
            }

            const phase = (game.time - orb.age) * GEM_PHASE_PER_SECOND;
            const angle = time * GEM_SPIN + phase;
            const bob = Math.sin(time * GEM_BOB_SPEED + phase) * GEM_BOB * pop;
            const width = GEM_WIDTH * grow;
            gems.addTurned(
                x,
                y + bob,
                z,
                width,
                GEM_HEIGHT * grow,
                width,
                Math.cos(angle),
                Math.sin(angle),
                ORB_COLORS.xp,
            );
        }

        bars.flush();
        chests.flush();
        gems.flush();
        missiles.flush();
    }

    function warmUp(y: number, z: number) {
        for (const group of batches) {
            group.clear();
            group.add(0, y, z, 1, 1, 1, WHITE);
            group.flush();
        }
        missiles.warmUp(y, z);
    }

    function clear() {
        for (const group of batches) {
            group.clear();
            group.flush();
        }
        missiles.clear();
        missiles.flush();
    }

    return { sync, warmUp, clear };
}
