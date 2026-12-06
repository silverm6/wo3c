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

export type EndlessWaves = ReturnType<typeof createEndlessWaves>;

type SpawnEnemy = (enemy: EnemyId, x: number, z: number, scaling: EnemyScaling, packId: number) => void;

interface Pack {
    enemy: EnemyId;
    size: number;
    laneLeft: number;
    laneRight: number;
    scaling: EnemyScaling;
    id: number;
}

const SPAWN_EDGE_MARGIN = 0.5;
const SPAWN_MAX_X = FIELD_HALF_WIDTH - SPAWN_EDGE_MARGIN;

export function createEndlessWaves(rng: Rng) {
    const enemyIds = Object.keys(ENEMIES) as EnemyId[];
    const bossEnemies = enemyIds.filter((id) => ENEMIES[id].isBoss);
    const regularEnemies = enemyIds.filter((id) => !ENEMIES[id].isBoss);
    const bossPackId = 0;

    let time = 0;
    let nextBossAt = BOSS_INTERVAL;
    let lastPackId = bossPackId;

    // The spawn line is split into equal lanes, one per pack, and each pack spawns somewhere in its own lane.
    function spawnWave(spawn: SpawnEnemy) {
        const packs = packsPerWaveAt(time);
        const laneWidth = (2 * SPAWN_MAX_X) / packs;
        for (let laneIndex = 0; laneIndex < packs; laneIndex++) {
            const laneLeft = -SPAWN_MAX_X + laneWidth * laneIndex;
            spawnPack(spawn, laneLeft, laneLeft + laneWidth);
        }
    }

    // The threat budget is a random 6–11 times the current difficulty. The pack is a single enemy type, picked at
    // random from those that fit at least 6 copies into the budget, or the cheapest if none do. During the first 60
    // seconds only the opening enemies can be picked; bosses never are. The pack holds as many as the budget buys,
    // between 6 and 40.
    function spawnPack(spawn: SpawnEnemy, laneLeft: number, laneRight: number) {
        const threatBudget = rng.float(PACK_THREAT_BUDGET.min, PACK_THREAT_BUDGET.max) * difficultyAt(time);
        const pool = time < OPENING_DURATION ? OPENING_ENEMIES : regularEnemies;
        const affordable = pool.filter((id) => threatBudget / ENEMIES[id].threat >= PACK_SIZE.min);
        const enemy = affordable.length > 0 ? rng.pick(affordable) : cheapestOf(pool);
        const size = Math.min(PACK_SIZE.max, Math.max(PACK_SIZE.min, Math.floor(threatBudget / ENEMIES[enemy].threat)));

        lastPackId++;
        placePack(rng, spawn, { enemy, size, laneLeft, laneRight, scaling: enemyScaling(time), id: lastPackId });
    }

    // A boss spawns at the center every 150 seconds, on top of the regular waves. A new wave starts once any enemy of
    // the most recent pack is 7 or more units in front of the spawn line, or that whole pack is dead.
    function tick(deltaTime: number, spawn: SpawnEnemy, isPackClearOfSpawn: (pack: number) => boolean) {
        time += deltaTime;
        if (time >= nextBossAt) {
            nextBossAt += BOSS_INTERVAL;
            const boss = rng.pick(bossEnemies);
            const scaling = enemyScaling(time);
            spawn(boss, 0, SPAWN_Z, scaling, bossPackId);
        }

        if (isPackClearOfSpawn(lastPackId)) {
            spawnWave(spawn);
        }
    }

    return { tick };
}

function cheapestOf(pool: EnemyId[]) {
    return pool.reduce((cheapest, id) => (ENEMIES[id].threat < ENEMIES[cheapest].threat ? id : cheapest));
}

// The pack is centered at a random spot in its lane. More enemies and bigger enemies spread out further, at least 1.2.
// Each enemy lands up to that spread to either side, kept 0.5 inside the field edges, and up to twice that spread
// behind the spawn line.
function placePack(rng: Rng, spawn: SpawnEnemy, { enemy, size, laneLeft, laneRight, scaling, id }: Pack) {
    const minPackSpread = 1.2;
    const packLooseness = 1.3;

    const center = rng.float(laneLeft, laneRight);
    const spread = Math.max(minPackSpread, ENEMIES[enemy].stats.radius * Math.sqrt(size) * packLooseness);
    for (let spawned = 0; spawned < size; spawned++) {
        const x = Math.min(SPAWN_MAX_X, Math.max(-SPAWN_MAX_X, center + rng.float(-spread, spread)));
        spawn(enemy, x, SPAWN_Z + rng.float(0, spread * 2), scaling, id);
    }
}
