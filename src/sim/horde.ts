import { ENEMIES, type EnemyId } from '../rulebook/enemies';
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
import { PACK_GAP, type EnemyScaling } from '../rulebook/difficulty';
import type { Combat } from './combat';
import { MAX_UNIT_RADIUS, type Emit, type Enemy, type SquadMember, type Unit } from './entities';
import { swapRemove } from '../util/swap_remove';

export function createHorde(squad: SquadMember[], emit: Emit) {
    const enemies: Enemy[] = [];
    const nearby: Unit[] = [];

    function spawn(id: EnemyId, x: number, z: number, scale: EnemyScaling, pack: number) {
        const definition = ENEMIES[id];
        const stats = {
            ...definition.stats,
            hp: definition.stats.hp * scale.hp,
            damage: definition.stats.damage * scale.damage,
            armor: definition.stats.armor + scale.armor,
            speed: definition.stats.speed * ENEMY_SPEED_SCALE,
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
            cooldown: 0,
            strike: undefined,
            slowBy: 0,
            slowFor: 0,
            pack,
        };
        enemies.push(enemy);
        emit({ kind: 'spawned', unit: enemy });
    }

    function act(deltaTime: number, combat: Combat) {
        for (const enemy of enemies) {
            const { stats } = enemy;
            const ranged = enemy.definition.attack === 'ranged';
            enemy.cooldown = Math.max(0, enemy.cooldown - deltaTime);
            enemy.slowFor = Math.max(0, enemy.slowFor - deltaTime);
            const target = nearestSquadMember(enemy, !ranged);
            if (!target) {
                enemy.velocityX = 0;
                enemy.velocityZ = 0;
                continue;
            }

            const deltaX = target.x - enemy.x;
            const deltaZ = target.z - enemy.z;
            const distance = Math.hypot(deltaX, deltaZ);
            const gap = distance - stats.radius - target.stats.radius;
            const standoff = ranged ? stats.range * RANGED_STANDOFF_RATIO : Math.min(stats.range, MELEE_STANDOFF);
            const speed = stats.speed * (enemy.slowFor > 0 ? 1 - enemy.slowBy : 1);
            const pace = gap > standoff ? speed / distance : 0;
            enemy.velocityX = deltaX * pace;
            enemy.velocityZ = deltaZ * pace;
            if (gap <= stats.range && enemy.cooldown === 0) {
                combat.attack(enemy, target);
            }
        }
    }

    function hasAdvanced(pack: number) {
        let alive = false;
        for (const enemy of enemies) {
            if (enemy.pack === pack) {
                alive = true;
                if (enemy.z <= SPAWN_Z - PACK_GAP) {
                    return true;
                }
            }
        }

        return !alive;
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

    function separate(combat: Combat) {
        for (const enemy of enemies) {
            const { radius, flying } = enemy.stats;
            for (const other of combat.enemyGrid.query(enemy.x, enemy.z, radius + MAX_UNIT_RADIUS, nearby)) {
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

                const push = (overlap / 2) * OVERLAP_PUSH;
                enemy.x += distance > 0 ? (deltaX / distance) * push : push;
                enemy.z += distance > 0 ? (deltaZ / distance) * push : 0;
            }
            enemy.x = Math.min(FIELD_HALF_WIDTH, Math.max(-FIELD_HALF_WIDTH, enemy.x));
            enemy.z = Math.max(SQUAD_Z + SQUAD_LINE_GAP + radius, enemy.z);
        }
    }

    function remove(index: number) {
        const enemy = enemies[index]!;
        swapRemove(enemies, index);
        emit({ kind: 'died', unit: enemy });
    }

    return { enemies, spawn, hasAdvanced, act, separate, remove };
}
