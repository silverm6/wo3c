import type { FixedWaves } from '../rulebook/battles';
import { ENEMIES, type EnemyId } from '../rulebook/enemies';
import {
    BOSS_INTERVAL,
    difficultyAt,
    enemyScaling,
    OPENING_ENEMIES,
    OPENING_TIME,
    packsAt,
    PACK_SIZE,
    PACK_THREAT,
    type EnemyScaling,
} from '../rulebook/difficulty';
import { FIELD_HALF_WIDTH, SPAWN_Z } from '../rulebook/rules';
import type { Rng } from './rng';

export type SpawnEnemy = (enemy: EnemyId, x: number, z: number, scaling: EnemyScaling, pack: number) => void;

export interface Director {
    tick(deltaTime: number, spawn: SpawnEnemy, hasAdvanced: (pack: number) => boolean): void;
}

const ENEMY_IDS = Object.keys(ENEMIES) as EnemyId[];
const BOSSES = ENEMY_IDS.filter((id) => ENEMIES[id].boss);
const REGULARS = ENEMY_IDS.filter((id) => !ENEMIES[id].boss);
const PACK_SPREAD = 1.2;
const PACK_LOOSENESS = 1.3;
const EDGE = 0.5;
const LIMIT = FIELD_HALF_WIDTH - EDGE;
const BOSS_PACK = 0;

function cheapestOf(pool: EnemyId[]) {
    return pool.reduce((cheapest, id) => (ENEMIES[id].threat < ENEMIES[cheapest].threat ? id : cheapest));
}

interface Pack {
    enemy: EnemyId;
    size: number;
    laneLeft: number;
    laneRight: number;
    scaling: EnemyScaling;
    number: number;
}

function placePack(rng: Rng, spawn: SpawnEnemy, { enemy, size, laneLeft, laneRight, scaling, number }: Pack) {
    const center = rng.range(laneLeft, laneRight);
    const spread = Math.max(PACK_SPREAD, ENEMIES[enemy].stats.radius * Math.sqrt(size) * PACK_LOOSENESS);
    for (let spawned = 0; spawned < size; spawned++) {
        const x = Math.min(LIMIT, Math.max(-LIMIT, center + rng.range(-spread, spread)));
        spawn(enemy, x, SPAWN_Z + rng.range(0, spread * 2), scaling, number);
    }
}

export function createDirector(rng: Rng): Director {
    let time = 0;
    let nextBossAt = BOSS_INTERVAL;
    let packNumber = BOSS_PACK;

    function spawnWave(spawn: SpawnEnemy) {
        const packs = packsAt(time);
        const lane = (2 * LIMIT) / packs;
        for (let pack = 0; pack < packs; pack++) {
            const left = -LIMIT + lane * pack;
            spawnPack(spawn, left, left + lane);
        }
    }

    function spawnPack(spawn: SpawnEnemy, laneLeft: number, laneRight: number) {
        const budget = rng.range(PACK_THREAT.min, PACK_THREAT.max) * difficultyAt(time);
        const pool = time < OPENING_TIME ? OPENING_ENEMIES : REGULARS;
        const affordable = pool.filter((id) => budget / ENEMIES[id].threat >= PACK_SIZE.min);
        const enemy = affordable.length > 0 ? rng.pick(affordable) : cheapestOf(pool);
        const size = Math.min(PACK_SIZE.max, Math.max(PACK_SIZE.min, Math.floor(budget / ENEMIES[enemy].threat)));
        packNumber++;
        placePack(rng, spawn, { enemy, size, laneLeft, laneRight, scaling: enemyScaling(time), number: packNumber });
    }

    function tick(deltaTime: number, spawn: SpawnEnemy, hasAdvanced: (pack: number) => boolean) {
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

export function createFixedWaves(rng: Rng, { interval, size, enemies }: FixedWaves): Director {
    let time = 0;
    let nextWaveAt = 0;
    let packNumber = BOSS_PACK;

    function tick(deltaTime: number, spawn: SpawnEnemy) {
        time += deltaTime;
        if (time < nextWaveAt) {
            return;
        }

        nextWaveAt += interval;
        packNumber++;
        const enemy = rng.pick(enemies);
        placePack(rng, spawn, {
            enemy,
            size,
            laneLeft: -LIMIT,
            laneRight: LIMIT,
            scaling: enemyScaling(time),
            number: packNumber,
        });
    }

    return { tick };
}
