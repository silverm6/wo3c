import { Color3 } from '@babylonjs/core/Maths/math.color';
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { CAMERA_PITCH } from './battlefield';
import { SIM_STEP_SECONDS } from '../../../engine/loop';
import { createXpGemMesh } from '../../../render/xp_gem';
import { createInstanceBatch } from '../../../render/instance_batch';
import { createUnlitMaterial } from '../../../render/materials';
import { createMissiles } from '../../../render/missiles';
import { FLY_HEIGHT, ORB_POP_TIME } from '../../../rulebook/rules';
import { definitionOf, groupMaxHp, type Enemy, type SquadGroup } from '../../../sim/entities';
import type { Game } from '../../../sim/game';
import { linearInterpolation } from '../../../util/math';

export const ORB_COLORS = { xp: new Color3(0.35, 0.85, 1), chest: new Color3(1, 0.8, 0.25) };
export const ORB_Y = 0.35;

export function createBattleOverlays(root: TransformNode) {
    const white = Color3.White();
    const barBackgroundColor = Color3.Black();
    const barBorderSize = 0.012;
    const barThickness = 0.1;
    const barMinWidth = 0.5;
    const barWidthPerRadius = 1.4;
    const groupBarWidth = 0.9;
    const barFillLift = 0.03;
    const projectileY = 1;
    const enemyProjectileColor = new Color3(1, 0.6, 0.6);
    const chestSize = 0.6;
    const xpGemWidth = 0.4;
    const xpGemHeight = 0.52;
    const xpGemSpin = 2.5;
    const xpGemPhasePerSecond = 2.4;
    const xpGemBob = 0.05;
    const xpGemBobSpeed = 4;
    const orbPopHeight = 1.2;

    const scene = root.getScene();
    const unlitMaterial = createUnlitMaterial('marker-flat', scene);

    function unlitBatch(mesh: Mesh, tilt = 0) {
        mesh.material = unlitMaterial;
        mesh.parent = root;

        return createInstanceBatch(mesh, tilt);
    }

    const barMesh = CreatePlane('health-bars', { size: 1 }, scene);
    const bars = unlitBatch(barMesh, CAMERA_PITCH);

    const chestMesh = CreateSphere('chests', { diameter: 1, segments: 8 }, scene);
    const chests = unlitBatch(chestMesh);

    const xpGemMesh = createXpGemMesh('xp-gems', ORB_COLORS.xp, scene);
    xpGemMesh.parent = root;
    const xpGems = createInstanceBatch(xpGemMesh);

    const missiles = createMissiles(root);
    const batches = [bars, chests, xpGems];

    const fillLiftY = Math.sin(CAMERA_PITCH) * barFillLift;
    const fillLiftZ = -Math.cos(CAMERA_PITCH) * barFillLift;

    const fillColor = new Color3();

    function addEnemyBar(enemy: Enemy, interpolation: number) {
        const { hp, radius, flying } = enemy.stats;
        const x = linearInterpolation(enemy.previousX, enemy.x, interpolation);
        const z = linearInterpolation(enemy.previousZ, enemy.z, interpolation);
        const y = barHeight(radius, flying);
        addBar(x, y, z, Math.max(barMinWidth, radius * barWidthPerRadius), enemy.hp / hp);
    }

    // One bar per group at the average position of its living troops, shown only while the group is hurt.
    function addGroupBar(group: SquadGroup, interpolation: number) {
        let living = 0;
        let x = 0;
        let z = 0;
        for (const member of group.members) {
            if (member.alive) {
                living++;
                x += linearInterpolation(member.previousX, member.x, interpolation);
                z += linearInterpolation(member.previousZ, member.z, interpolation);
            }
        }

        const maxHp = groupMaxHp(group);
        if (living === 0 || group.hp >= maxHp) {
            return;
        }

        const { radius, flying } = group.members[0]!.stats;
        const y = barHeight(radius, flying);
        addBar(x / living, y, z / living, groupBarWidth, group.hp / maxHp);
    }

    // The fill goes from green at full health through yellow at half to red at empty, and is left-aligned on the
    // background.
    function addBar(x: number, y: number, z: number, width: number, healthFraction: number) {
        const clampedHealth = Math.max(0, healthFraction);
        const filledWidth = clampedHealth * width;
        fillColor.set(Math.min(1, 2 - 2 * clampedHealth), Math.min(1, 2 * clampedHealth), 0);

        bars.add(x, y, z, width + barBorderSize * 2, barThickness + barBorderSize * 2, 1, barBackgroundColor);
        bars.add(x - (width - filledWidth) / 2, y + fillLiftY, z + fillLiftZ, filledWidth, barThickness, 1, fillColor);
    }

    function draw(game: Game, interpolation: number) {
        bars.clear();
        chests.clear();
        xpGems.clear();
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
            const { weapon } = definitionOf(projectile.source);
            const x = linearInterpolation(projectile.previousX, projectile.x, interpolation);
            const z = linearInterpolation(projectile.previousZ, projectile.z, interpolation);
            missiles.add(
                weapon,
                x,
                projectileY,
                z,
                projectile.velocityX / speed,
                projectile.velocityZ / speed,
                renderTime,
                projectile.source.kind === 'squad' ? white : enemyProjectileColor,
            );
        }

        for (const orb of game.orbs) {
            const popProgress = Math.min(1, orb.age / ORB_POP_TIME);
            const growScale = 0.4 + 0.6 * popProgress;
            const x = linearInterpolation(orb.previousX, orb.x, interpolation);
            const y = ORB_Y + Math.sin(popProgress * Math.PI) * orbPopHeight;
            const z = linearInterpolation(orb.previousZ, orb.z, interpolation);
            if (orb.kind === 'chest') {
                const size = chestSize * growScale;
                chests.add(x, y, z, size, size, size, ORB_COLORS.chest);
                continue;
            }

            const phase = (game.time - orb.age) * xpGemPhasePerSecond;
            const angle = renderTime * xpGemSpin + phase;
            const bob = Math.sin(renderTime * xpGemBobSpeed + phase) * xpGemBob * popProgress;
            const width = xpGemWidth * growScale;
            xpGems.add(
                x,
                y + bob,
                z,
                width,
                xpGemHeight * growScale,
                width,
                ORB_COLORS.xp,
                1,
                Math.cos(angle),
                Math.sin(angle),
            );
        }

        bars.flush();
        chests.flush();
        xpGems.flush();
        missiles.flush();
    }

    function warmUp(y: number, z: number) {
        for (const batch of batches) {
            batch.clear();
            batch.add(0, y, z, 1, 1, 1, white);
            batch.flush();
        }
        missiles.warmUp(y, z);
    }

    return { draw, warmUp };
}

function barHeight(radius: number, flying: boolean) {
    const barBaseY = 0.8;
    const barYPerRadius = 2.2;

    return (flying ? FLY_HEIGHT : 0) + barBaseY + radius * barYPerRadius;
}
