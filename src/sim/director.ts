import { ENEMIES, type EnemyId } from '@/rulebook/enemies';
import {
    BOSS_INTERVAL,
    difficulty,
    enemyScaling,
    packsAt,
    PACK_SIZE,
    PACK_THREAT,
    type EnemyScaling,
} from '@/rulebook/difficulty';
import { FIELD_HALF_WIDTH, SPAWN_Z } from '@/rulebook/rules';
import type { Rng } from '@/sim/rng';

export type SpawnEnemy = (enemy: EnemyId, x: number, z: number, scaling: EnemyScaling, pack: number) => void;

const ENEMY_IDS = Object.keys(ENEMIES) as EnemyId[];
const BOSSES = ENEMY_IDS.filter((id) => ENEMIES[id].boss);
const REGULARS = ENEMY_IDS.filter((id) => !ENEMIES[id].boss);
const CHEAPEST = REGULARS.reduce((cheapest, id) => (ENEMIES[id].threat < ENEMIES[cheapest].threat ? id : cheapest));
const PACK_SPREAD = 1.2;
const PACK_LOOSENESS = 1.3;
const EDGE = 0.5;
const BOSS_PACK = 0;

export function createDirector(rng: Rng) {
    let time = 0;
    let nextBossAt = BOSS_INTERVAL;
    let packNumber = BOSS_PACK;

    function spawnWave(spawn: SpawnEnemy) {
        const packs = packsAt(time);
        const limit = FIELD_HALF_WIDTH - EDGE;
        const lane = (2 * limit) / packs;
        for (let pack = 0; pack < packs; pack++) {
            const left = -limit + lane * pack;
            spawnPack(spawn, left, left + lane);
        }
    }

    function spawnPack(spawn: SpawnEnemy, laneLeft: number, laneRight: number) {
        const budget = rng.range(PACK_THREAT.min, PACK_THREAT.max) * difficulty(time);
        const affordable = REGULARS.filter((id) => budget / ENEMIES[id].threat >= PACK_SIZE.min);
        const enemy = affordable.length > 0 ? rng.pick(affordable) : CHEAPEST;

        const { threat, stats } = ENEMIES[enemy];
        const size = Math.min(PACK_SIZE.max, Math.max(PACK_SIZE.min, Math.floor(budget / threat)));
        const limit = FIELD_HALF_WIDTH - EDGE;
        const center = rng.range(laneLeft, laneRight);
        const spread = Math.max(PACK_SPREAD, stats.radius * Math.sqrt(size) * PACK_LOOSENESS);
        const scaling = enemyScaling(time);
        packNumber++;

        for (let spawned = 0; spawned < size; spawned++) {
            const x = Math.min(limit, Math.max(-limit, center + rng.range(-spread, spread)));
            spawn(enemy, x, SPAWN_Z + rng.range(0, spread * 2), scaling, packNumber);
        }
    }

    function tick(deltaTime: number, hasAdvanced: (pack: number) => boolean, spawn: SpawnEnemy) {
        time += deltaTime;
        if (time >= nextBossAt) {
            nextBossAt += BOSS_INTERVAL;
            spawn(rng.pick(BOSSES), 0, SPAWN_Z, enemyScaling(time, true), BOSS_PACK);
        }

        if (hasAdvanced(packNumber)) {
            spawnWave(spawn);
        }
    }

    return { tick };
}
