import type { FixedWaves } from '../rulebook/battles';
import { ENEMIES, type EnemyId } from '../rulebook/enemies';
import {
    BOSS_INTERVAL,
    difficultyAt,
    enemyScaling,
    OPENING_ENEMIES,
    OPENING_DURATION,
    packsPerWaveAt,
    PACK_SIZE,
    PACK_THREAT_BUDGET,
    type EnemyScaling,
} from '../rulebook/difficulty';
import { FIELD_HALF_WIDTH, SPAWN_Z } from '../rulebook/rules';
import type { Rng } from './rng';

export type SpawnEnemy = (enemy: EnemyId, x: number, z: number, scaling: EnemyScaling, packId: number) => void;

export interface WaveSpawner {
    tick(deltaTime: number, spawn: SpawnEnemy, isPackClearOfSpawn: (pack: number) => boolean): void;
}

const ENEMY_IDS = Object.keys(ENEMIES) as EnemyId[];
const BOSS_ENEMIES = ENEMY_IDS.filter((id) => ENEMIES[id].isBoss);
const REGULAR_ENEMIES = ENEMY_IDS.filter((id) => !ENEMIES[id].isBoss);
const MIN_PACK_SPREAD = 1.2;
const PACK_LOOSENESS = 1.3;
const SPAWN_EDGE_MARGIN = 0.5;
const SPAWN_MAX_X = FIELD_HALF_WIDTH - SPAWN_EDGE_MARGIN;
const BOSS_PACK_ID = 0;

function cheapestOf(pool: EnemyId[]) {
    return pool.reduce((cheapest, id) => (ENEMIES[id].threat < ENEMIES[cheapest].threat ? id : cheapest));
}

interface Pack {
    enemy: EnemyId;
    size: number;
    laneLeft: number;
    laneRight: number;
    scaling: EnemyScaling;
    id: number;
}

function placePack(rng: Rng, spawn: SpawnEnemy, { enemy, size, laneLeft, laneRight, scaling, id }: Pack) {
    const center = rng.float(laneLeft, laneRight);
    const spread = Math.max(MIN_PACK_SPREAD, ENEMIES[enemy].stats.radius * Math.sqrt(size) * PACK_LOOSENESS);
    for (let spawned = 0; spawned < size; spawned++) {
        const x = Math.min(SPAWN_MAX_X, Math.max(-SPAWN_MAX_X, center + rng.float(-spread, spread)));
        spawn(enemy, x, SPAWN_Z + rng.float(0, spread * 2), scaling, id);
    }
}

export function createEndlessWaves(rng: Rng): WaveSpawner {
    let time = 0;
    let nextBossAt = BOSS_INTERVAL;
    let lastPackId = BOSS_PACK_ID;

    function spawnWave(spawn: SpawnEnemy) {
        const packs = packsPerWaveAt(time);
        const laneWidth = (2 * SPAWN_MAX_X) / packs;
        for (let laneIndex = 0; laneIndex < packs; laneIndex++) {
            const laneLeft = -SPAWN_MAX_X + laneWidth * laneIndex;
            spawnPack(spawn, laneLeft, laneLeft + laneWidth);
        }
    }

    function spawnPack(spawn: SpawnEnemy, laneLeft: number, laneRight: number) {
        const threatBudget = rng.float(PACK_THREAT_BUDGET.min, PACK_THREAT_BUDGET.max) * difficultyAt(time);
        const pool = time < OPENING_DURATION ? OPENING_ENEMIES : REGULAR_ENEMIES;
        const affordable = pool.filter((id) => threatBudget / ENEMIES[id].threat >= PACK_SIZE.min);
        const enemy = affordable.length > 0 ? rng.pick(affordable) : cheapestOf(pool);
        const size = Math.min(PACK_SIZE.max, Math.max(PACK_SIZE.min, Math.floor(threatBudget / ENEMIES[enemy].threat)));
        lastPackId++;
        placePack(rng, spawn, { enemy, size, laneLeft, laneRight, scaling: enemyScaling(time), id: lastPackId });
    }

    function tick(deltaTime: number, spawn: SpawnEnemy, isPackClearOfSpawn: (pack: number) => boolean) {
        time += deltaTime;
        if (time >= nextBossAt) {
            nextBossAt += BOSS_INTERVAL;
            spawn(rng.pick(BOSS_ENEMIES), 0, SPAWN_Z, enemyScaling(time, true), BOSS_PACK_ID);
        }

        if (isPackClearOfSpawn(lastPackId)) {
            spawnWave(spawn);
        }
    }

    return { tick };
}

export function createFixedWaves(rng: Rng, { secondsBetweenWaves, packSize, enemies }: FixedWaves): WaveSpawner {
    let time = 0;
    let nextWaveAt = 0;
    let lastPackId = BOSS_PACK_ID;

    function tick(deltaTime: number, spawn: SpawnEnemy) {
        time += deltaTime;
        if (time < nextWaveAt) {
            return;
        }

        nextWaveAt += secondsBetweenWaves;
        lastPackId++;
        const enemy = rng.pick(enemies);
        placePack(rng, spawn, {
            enemy,
            size: packSize,
            laneLeft: -SPAWN_MAX_X,
            laneRight: SPAWN_MAX_X,
            scaling: enemyScaling(time),
            id: lastPackId,
        });
    }

    return { tick };
}
