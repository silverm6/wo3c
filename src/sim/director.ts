import { ENEMIES, type EnemyId } from '@/rulebook/enemies';
import {
    BOSS_INTERVAL,
    difficulty,
    EASY_PACK_SIZE,
    enemyScaling,
    isEasyPack,
    MAX_EMPTY_FIELD_TIME,
    PACK_THREAT,
    START_THREAT,
    threatPerSecond,
    type EnemyScaling,
} from '@/rulebook/difficulty';
import { FIELD_HALF_WIDTH, SPAWN_Z } from '@/rulebook/rules';
import type { Rng } from '@/sim/rng';

export type SpawnEnemy = (enemy: EnemyId, x: number, z: number, scaling: EnemyScaling) => void;

const ENEMY_IDS = Object.keys(ENEMIES) as EnemyId[];
const BOSSES = ENEMY_IDS.filter((id) => ENEMIES[id].boss);
const REGULARS = ENEMY_IDS.filter((id) => !ENEMIES[id].boss);
const CHEAPEST = REGULARS.reduce((cheapest, id) => (ENEMIES[id].threat < ENEMIES[cheapest].threat ? id : cheapest));
const PACK_SPREAD = 1.2;
const SPAWN_DEPTH = 2;
const EDGE = 0.5;

export function createDirector(rng: Rng) {
    let time = 0;
    let threat = START_THREAT;
    let nextBossAt = BOSS_INTERVAL;
    let packNumber = 1;
    let emptyFieldTime = 0;
    let pack = rollPack();

    function rollPack() {
        if (isEasyPack(packNumber)) {
            const size = rng.int(EASY_PACK_SIZE.min, EASY_PACK_SIZE.max);

            return { enemy: CHEAPEST, size, cost: size * ENEMIES[CHEAPEST].threat };
        }

        const budget = rng.range(PACK_THREAT.min, PACK_THREAT.max) * difficulty(time);
        const affordable = REGULARS.filter((id) => ENEMIES[id].threat <= budget);
        const enemy = affordable.length > 0 ? rng.pick(affordable) : CHEAPEST;
        const size = Math.max(1, Math.floor(budget / ENEMIES[enemy].threat));

        return { enemy, size, cost: size * ENEMIES[enemy].threat };
    }

    function spawnPack(spawn: SpawnEnemy) {
        const limit = FIELD_HALF_WIDTH - EDGE;
        const center = rng.range(-limit, limit);
        const scaling = enemyScaling(time, packNumber);
        for (let spawned = 0; spawned < pack.size; spawned++) {
            const x = Math.min(limit, Math.max(-limit, center + rng.range(-PACK_SPREAD, PACK_SPREAD)));
            spawn(pack.enemy, x, SPAWN_Z + rng.range(0, SPAWN_DEPTH), scaling);
        }
    }

    function tick(deltaTime: number, enemiesAlive: number, spawn: SpawnEnemy) {
        time += deltaTime;
        threat += threatPerSecond(time, packNumber) * deltaTime;
        emptyFieldTime = enemiesAlive > 0 ? 0 : emptyFieldTime + deltaTime;
        if (emptyFieldTime >= MAX_EMPTY_FIELD_TIME) {
            emptyFieldTime = 0;
            threat = Math.max(threat, pack.cost);
        }

        if (time >= nextBossAt) {
            nextBossAt += BOSS_INTERVAL;
            spawn(rng.pick(BOSSES), 0, SPAWN_Z, enemyScaling(time, packNumber));
        }

        while (threat >= pack.cost) {
            threat -= pack.cost;
            spawnPack(spawn);
            packNumber++;
            pack = rollPack();
        }
    }

    return { tick };
}
