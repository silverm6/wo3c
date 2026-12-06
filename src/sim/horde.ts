import { ENEMIES, type EnemyId } from '../rulebook/enemies';
import type { CombatStats } from '../rulebook/combat';
import {
    MELEE_STANDOFF,
    ENEMY_SPEED_SCALE,
    FIELD_HALF_WIDTH,
    SQUAD_LINE_GAP,
    RANGED_STANDOFF_RATIO,
    OVERLAP_PUSH,
    SPAWN_Z,
    SQUAD_Z,
} from '../rulebook/rules';
import { PACK_SPACING, type EnemyScaling } from '../rulebook/difficulty';
import type { Combat } from './combat';
import { MAX_UNIT_RADIUS, type Emit, type Enemy, type SquadMember, type Unit } from './entities';
import { swapRemove } from '../util/swap_remove';

export function createHorde(squad: SquadMember[], emit: Emit) {
    const enemies: Enemy[] = [];
    const nearbyScratch: Unit[] = [];

    // The enemy's listed stats with HP and damage scaled up for the time, the time's extra armor added, and 2.5 times
    // the move speed.
    function spawn(id: EnemyId, x: number, z: number, scaling: EnemyScaling, packId: number) {
        const definition = ENEMIES[id];
        const stats: CombatStats = {
            ...definition.stats,
            hp: definition.stats.hp * scaling.hp,
            damage: definition.stats.damage * scaling.damage,
            armor: definition.stats.armor + scaling.armor,
            moveSpeed: definition.stats.moveSpeed * ENEMY_SPEED_SCALE,
        };

        const enemy: Enemy = {
            kind: 'enemy',
            id,
            definition,
            stats,
            x,
            z,
            previousX: x,
            previousZ: z,
            velocityX: 0,
            velocityZ: 0,
            hp: stats.hp,
            cooldownLeft: 0,
            pendingStrike: undefined,
            slowAmount: 0,
            slowTimeLeft: 0,
            packId,
        };

        enemies.push(enemy);
        emit({ kind: 'spawned', unit: enemy });
    }

    // Melee enemies go for the closest troop in the front row, ranged ones for the closest troop overall. They stop
    // once the gap between edges is within their standoff: 85% of range for ranged, range but at most 0.5 for melee.
    // Slowed enemies lose the slow's share of their speed. They attack when the gap is within range and their cooldown
    // is done.
    function chaseAndAttack(deltaTime: number, combat: Combat) {
        for (const enemy of enemies) {
            const { stats } = enemy;
            const ranged = enemy.definition.attack === 'ranged';

            enemy.cooldownLeft = Math.max(0, enemy.cooldownLeft - deltaTime);
            enemy.slowTimeLeft = Math.max(0, enemy.slowTimeLeft - deltaTime);

            const target = nearestSquadMember(enemy, !ranged);
            if (!target) {
                enemy.velocityX = 0;
                enemy.velocityZ = 0;
                continue;
            }

            const deltaX = target.x - enemy.x;
            const deltaZ = target.z - enemy.z;
            const distance = Math.hypot(deltaX, deltaZ);
            const edgeGap = distance - stats.radius - target.stats.radius;

            const standoff = ranged ? stats.range * RANGED_STANDOFF_RATIO : Math.min(stats.range, MELEE_STANDOFF);
            const speed = stats.moveSpeed * (enemy.slowTimeLeft > 0 ? 1 - enemy.slowAmount : 1);
            const speedPerDistance = edgeGap > standoff ? speed / distance : 0;
            enemy.velocityX = deltaX * speedPerDistance;
            enemy.velocityZ = deltaZ * speedPerDistance;

            if (edgeGap <= stats.range && enemy.cooldownLeft === 0) {
                combat.startAttack(enemy, target);
            }
        }
    }

    // True once any enemy of the pack is 7 or more units in front of the spawn line, or none of it is left.
    function isPackClearOfSpawn(pack: number) {
        let packAlive = false;
        for (const enemy of enemies) {
            if (enemy.packId === pack) {
                packAlive = true;
                if (enemy.z <= SPAWN_Z - PACK_SPACING) {
                    return true;
                }
            }
        }

        return !packAlive;
    }

    function nearestSquadMember(enemy: Enemy, frontRowOnly: boolean) {
        let nearest: SquadMember | undefined;
        let nearestDistance = Infinity;
        for (const member of squad) {
            if (!member.alive || (frontRowOnly && !member.frontRow)) {
                continue;
            }

            const distance = Math.hypot(member.x - enemy.x, member.z - enemy.z);
            if (distance < nearestDistance) {
                nearest = member;
                nearestDistance = distance;
            }
        }

        return nearest;
    }

    // Overlapping enemies on the same layer (ground or air) each move away from the other by a quarter of the overlap.
    // Enemies are then kept inside the field and in front of the squad line.
    function pushApartOverlaps(combat: Combat) {
        for (const enemy of enemies) {
            const { radius, flying } = enemy.stats;
            for (const other of combat.enemyGrid.findNear(enemy.x, enemy.z, radius + MAX_UNIT_RADIUS, nearbyScratch)) {
                if (other === enemy || other.stats.flying !== flying) {
                    continue;
                }

                const deltaX = enemy.x - other.x;
                const deltaZ = enemy.z - other.z;
                const distance = Math.hypot(deltaX, deltaZ);
                const overlap = radius + other.stats.radius - distance;
                if (overlap <= 0) {
                    continue;
                }

                const pushDistance = (overlap / 2) * OVERLAP_PUSH;
                enemy.x += distance > 0 ? (deltaX / distance) * pushDistance : pushDistance;
                enemy.z += distance > 0 ? (deltaZ / distance) * pushDistance : 0;
            }

            enemy.x = Math.min(FIELD_HALF_WIDTH, Math.max(-FIELD_HALF_WIDTH, enemy.x));
            enemy.z = Math.max(SQUAD_Z + SQUAD_LINE_GAP + radius, enemy.z);
        }
    }

    function removeDeadAt(index: number) {
        const enemy = enemies[index]!;
        swapRemove(enemies, index);
        emit({ kind: 'died', unit: enemy });
    }

    return { enemies, spawn, isPackClearOfSpawn, chaseAndAttack, pushApartOverlaps, removeDeadAt };
}
