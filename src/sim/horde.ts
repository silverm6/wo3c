import { ENEMIES, type EnemyId } from '@/rulebook/enemies';
import { AGGRO_BONUS, CONTACT_GAP, ENEMY_SPEED_SCALE, FIELD_HALF_WIDTH, SEPARATION } from '@/rulebook/rules';
import type { EnemyScaling } from '@/rulebook/difficulty';
import type { Combat } from '@/sim/combat';
import { MAX_RADIUS, type Emit, type Enemy, type Unit } from '@/sim/entities';
import { removeAt } from '@/util/remove_at';

export function createHorde(emit: Emit) {
    const enemies: Enemy[] = [];
    const nearby: Unit[] = [];

    function spawn(id: EnemyId, x: number, z: number, scale: EnemyScaling) {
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
        };
        enemies.push(enemy);
        emit({ kind: 'spawned', unit: enemy });
    }

    function act(deltaTime: number, combat: Combat) {
        for (const enemy of enemies) {
            const { stats } = enemy;
            enemy.cooldown = Math.max(0, enemy.cooldown - deltaTime);
            const target = combat.findTarget(enemy, stats.range + AGGRO_BONUS);
            if (!target) {
                enemy.velocityX = 0;
                enemy.velocityZ = -stats.speed;
                continue;
            }

            const deltaX = target.x - enemy.x;
            const deltaZ = target.z - enemy.z;
            const distance = Math.hypot(deltaX, deltaZ);
            const gap = distance - stats.radius - target.stats.radius;
            const pace = gap > Math.min(stats.range, CONTACT_GAP) ? stats.speed / distance : 0;
            enemy.velocityX = deltaX * pace;
            enemy.velocityZ = deltaZ * pace;
            if (gap <= stats.range && enemy.cooldown === 0) {
                combat.attack(enemy, target);
            }
        }
    }

    function separate(combat: Combat) {
        for (const enemy of enemies) {
            const { radius, flying } = enemy.stats;
            for (const other of combat.enemyGrid.query(enemy.x, enemy.z, radius + MAX_RADIUS, nearby)) {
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

                const push = (overlap / 2) * SEPARATION;
                enemy.x += distance > 0 ? (deltaX / distance) * push : push;
                enemy.z += distance > 0 ? (deltaZ / distance) * push : 0;
            }
            enemy.x = Math.min(FIELD_HALF_WIDTH, Math.max(-FIELD_HALF_WIDTH, enemy.x));
        }
    }

    function remove(index: number, kind: 'died' | 'removed') {
        const enemy = enemies[index]!;
        enemy.hp = Math.min(enemy.hp, 0);
        removeAt(enemies, index);
        emit({ kind, unit: enemy });
    }

    return { enemies, spawn, act, separate, remove };
}
