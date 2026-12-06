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

    // A boss shows up at regular intervals, on top of the regular waves. A new wave starts once the last pack has moved
    // far enough from the spawn line, or is dead.
    function tick(secondsSinceLastUpdate: number, spawn: SpawnEnemy, isPackClearOfSpawn: (pack: number) => boolean) {
        time += secondsSinceLastUpdate;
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

    // The spawn line is split into equal lanes, one per pack, and each pack spawns somewhere in its own lane.
    function spawnWave(spawn: SpawnEnemy) {
        const packs = packsPerWaveAt(time);
        const laneWidth = (2 * SPAWN_MAX_X) / packs;

        for (let laneIndex = 0; laneIndex < packs; laneIndex++) {
            const laneLeft = -SPAWN_MAX_X + laneWidth * laneIndex;
            spawnPack(spawn, laneLeft, laneLeft + laneWidth);
        }
    }

    // Each pack gets a random threat budget that grows with difficulty. It is one enemy type, picked at random from
    // those cheap enough to make a decent-sized pack, or the cheapest if none are. Early on only the opening enemies
    // appear, and bosses never do here. The pack is as big as the budget allows, within limits.
    function spawnPack(spawn: SpawnEnemy, laneLeft: number, laneRight: number) {
        const threatBudget = rng.float(PACK_THREAT_BUDGET.min, PACK_THREAT_BUDGET.max) * difficultyAt(time);
        const pool = time < OPENING_DURATION ? OPENING_ENEMIES : regularEnemies;
        const affordable = pool.filter((id) => threatBudget / ENEMIES[id].threat >= PACK_SIZE.min);
        const enemy = affordable.length > 0 ? rng.pick(affordable) : cheapestOf(pool);
        const size = Math.min(PACK_SIZE.max, Math.max(PACK_SIZE.min, Math.floor(threatBudget / ENEMIES[enemy].threat)));

        lastPackId++;
        placePack(rng, spawn, { enemy, size, laneLeft, laneRight, scaling: enemyScaling(time), id: lastPackId });
    }

    return { tick };
}

function cheapestOf(pool: EnemyId[]) {
    return pool.reduce((cheapest, id) => (ENEMIES[id].threat < ENEMIES[cheapest].threat ? id : cheapest));
}

// The pack is centered at a random spot in its lane and scattered around it, wider for bigger packs and bigger enemies,
// staying inside the field.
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
