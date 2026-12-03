import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { Scene } from '@babylonjs/core/scene';
import { CAMERA_PITCH } from './battlefield';
import { SIM_STEP_SECONDS } from '../../engine/loop';
import { createGemMesh } from '../../render/gem';
import { createInstanceBatch } from '../../render/instance_batch';
import { createMissiles } from '../../render/missiles';
import { FLY_HEIGHT, ORB_POP_TIME } from '../../rulebook/rules';
import { definitionOf, groupMaxHp, type Enemy, type SquadGroup } from '../../sim/entities';
import type { Game } from '../../sim/game';

const WHITE = Color3.White();
const BAR_BACKGROUND_COLOR = Color3.Black();
const BAR_BORDER_SIZE = 0.012;
const BAR_HEIGHT = 0.1;
const BAR_MIN_WIDTH = 0.5;
const BAR_WIDTH_PER_RADIUS = 1.4;
const GROUP_BAR_WIDTH = 0.9;
const BAR_BASE_Y = 0.8;
const BAR_Y_PER_RADIUS = 2.2;
const BAR_FILL_LIFT = 0.03;
const PROJECTILE_Y = 1;
const ENEMY_PROJECTILE_COLOR = new Color3(1, 0.6, 0.6);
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

export function createBattleOverlays(scene: Scene) {
    const unlitMaterial = new StandardMaterial('marker-flat', scene);
    unlitMaterial.disableLighting = true;
    unlitMaterial.emissiveColor = WHITE;
    unlitMaterial.backFaceCulling = false;

    function unlitBatch(mesh: Mesh, tilt = 0) {
        mesh.material = unlitMaterial;
        mesh.isPickable = false;

        return createInstanceBatch(mesh, tilt);
    }

    const barMesh = CreatePlane('health-bars', { size: 1 }, scene);
    const bars = unlitBatch(barMesh, CAMERA_PITCH);
    const chestMesh = CreateSphere('chests', { diameter: 1, segments: 8 }, scene);
    const chests = unlitBatch(chestMesh);
    const gemMesh = createGemMesh('gems', ORB_COLORS.xp, scene);
    const gems = createInstanceBatch(gemMesh);
    const missiles = createMissiles(scene);
    const batches = [bars, chests, gems];
    const fillLiftY = Math.sin(CAMERA_PITCH) * BAR_FILL_LIFT;
    const fillLiftZ = -Math.cos(CAMERA_PITCH) * BAR_FILL_LIFT;

    const fillColor = new Color3();

    function addEnemyBar(enemy: Enemy, interpolation: number) {
        const { hp, radius, flying } = enemy.stats;
        const x = enemy.previousX + (enemy.x - enemy.previousX) * interpolation;
        const z = enemy.previousZ + (enemy.z - enemy.previousZ) * interpolation;
        addBar(x, barHeight(radius, flying), z, Math.max(BAR_MIN_WIDTH, radius * BAR_WIDTH_PER_RADIUS), enemy.hp / hp);
    }

    function addGroupBar(group: SquadGroup, interpolation: number) {
        let living = 0;
        let x = 0;
        let z = 0;
        for (const member of group.members) {
            if (member.alive) {
                living++;
                x += member.previousX + (member.x - member.previousX) * interpolation;
                z += member.previousZ + (member.z - member.previousZ) * interpolation;
            }
        }

        const maxHp = groupMaxHp(group);
        if (living === 0 || group.hp >= maxHp) {
            return;
        }

        const { radius, flying } = group.members[0]!.stats;
        addBar(x / living, barHeight(radius, flying), z / living, GROUP_BAR_WIDTH, group.hp / maxHp);
    }

    function addBar(x: number, y: number, z: number, width: number, healthFraction: number) {
        const clampedHealth = Math.max(0, healthFraction);
        const filledWidth = clampedHealth * width;
        fillColor.set(Math.min(1, 2 - 2 * clampedHealth), Math.min(1, 2 * clampedHealth), 0);
        bars.add(x, y, z, width + BAR_BORDER_SIZE * 2, BAR_HEIGHT + BAR_BORDER_SIZE * 2, 1, BAR_BACKGROUND_COLOR);
        bars.add(x - (width - filledWidth) / 2, y + fillLiftY, z + fillLiftZ, filledWidth, BAR_HEIGHT, 1, fillColor);
    }

    function draw(game: Game, interpolation: number) {
        bars.clear();
        chests.clear();
        gems.clear();
        missiles.clear();

        for (const enemy of game.enemies) {
            if (enemy.hp > 0 && enemy.hp < enemy.stats.hp) {
                addEnemyBar(enemy, interpolation);
            }
        }
        for (const group of game.squadGroups) {
            addGroupBar(group, interpolation);
        }

        const renderTime = game.time + interpolation * SIM_STEP_SECONDS;
        for (const projectile of game.projectiles) {
            const length = Math.hypot(projectile.velocityX, projectile.velocityZ);
            const speed = length === 0 ? 1 : length;
            missiles.add(
                definitionOf(projectile.source).weapon,
                projectile.previousX + (projectile.x - projectile.previousX) * interpolation,
                PROJECTILE_Y,
                projectile.previousZ + (projectile.z - projectile.previousZ) * interpolation,
                projectile.velocityX / speed,
                projectile.velocityZ / speed,
                renderTime,
                projectile.source.kind === 'squad' ? WHITE : ENEMY_PROJECTILE_COLOR,
            );
        }

        for (const orb of game.orbs) {
            const popProgress = Math.min(1, orb.age / ORB_POP_TIME);
            const growScale = 0.4 + 0.6 * popProgress;
            const x = orb.previousX + (orb.x - orb.previousX) * interpolation;
            const y = ORB_Y + Math.sin(popProgress * Math.PI) * ORB_POP_HEIGHT;
            const z = orb.previousZ + (orb.z - orb.previousZ) * interpolation;
            if (orb.kind === 'chest') {
                const size = CHEST_SIZE * growScale;
                chests.add(x, y, z, size, size, size, ORB_COLORS.chest);
                continue;
            }

            const phase = (game.time - orb.age) * GEM_PHASE_PER_SECOND;
            const angle = renderTime * GEM_SPIN + phase;
            const bob = Math.sin(renderTime * GEM_BOB_SPEED + phase) * GEM_BOB * popProgress;
            const width = GEM_WIDTH * growScale;
            gems.addFacing(
                x,
                y + bob,
                z,
                width,
                GEM_HEIGHT * growScale,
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
        for (const batch of batches) {
            batch.clear();
            batch.add(0, y, z, 1, 1, 1, WHITE);
            batch.flush();
        }
        missiles.warmUp(y, z);
    }

    function clear() {
        for (const batch of batches) {
            batch.clear();
            batch.flush();
        }
        missiles.clear();
        missiles.flush();
    }

    return { draw, warmUp, clear };
}
