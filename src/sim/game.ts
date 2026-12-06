import { ORB_POP_TIME, ORB_PULL_SPEED, SCORE_PER_SECOND, SCORE_PER_XP, SQUAD_Z } from '../rulebook/rules';
import { STARTING_SQUAD, type StartingSquad } from '../rulebook/squad';
import { CHEST_PICKS } from '../rulebook/upgrades';
import { createCombat } from './combat';
import { createEndlessWaves } from './director';
import { moveByVelocity, savePreviousPositions, type Emit, type Orb } from './entities';
import { createReinforcements } from './reinforcements';
import { createHorde } from './horde';
import { createProgression, type Progression } from './progression';
import { createRng } from './rng';
import { createSquad } from './squad';
import { swapRemove } from '../util/swap_remove';

export type Game = ReturnType<typeof createGame>;

type ProgressionView = Pick<
    Progression,
    'units' | 'globalUpgrades' | 'level' | 'xp' | 'xpToNextLevel' | 'offeredCards'
>;

interface GameOptions {
    seed: number;
    startingSquad?: StartingSquad;
    onEvent?: Emit;
}

export function createGame({ seed, startingSquad = STARTING_SQUAD, onEvent = () => {} }: GameOptions) {
    const rng = createRng(seed);
    const progression = createProgression(rng, startingSquad);
    const director = createEndlessWaves(rng);
    const squad = createSquad(progression, onEvent);
    const reinforcements = createReinforcements(rng, progression, onEvent);
    const horde = createHorde(squad.members, onEvent);
    const combat = createCombat(rng, squad.members, horde.enemies, onEvent);
    const orbs: Orb[] = [];

    let defeated = false;
    let score = 0;
    let kills = 0;
    let time = 0;
    let pausedByPlayer = false;

    function isPaused() {
        return defeated || pausedByPlayer || progression.offeredCards !== undefined;
    }

    function setPausedByPlayer(paused: boolean) {
        pausedByPlayer = paused;
    }

    function tick(deltaTime: number) {
        if (isPaused()) {
            return;
        }

        savePositions();
        time += deltaTime;
        director.tick(deltaTime, horde.spawn, horde.isPackClearOfSpawn);

        squad.moveTowardFormation(deltaTime);
        squad.regenerate(deltaTime);
        if (reinforcements.tick(deltaTime, squad.reinforcementSide)) {
            squad.syncWithProgression();
        }

        combat.rebuildGrids();
        combat.tickStrikes(deltaTime);
        squad.attackNearestEnemies(deltaTime, combat);
        horde.chaseAndAttack(deltaTime, combat);

        moveByVelocity(squad.members, deltaTime);
        moveByVelocity(horde.enemies, deltaTime);
        horde.pushApartOverlaps(combat);

        combat.tickProjectiles(deltaTime);
        squad.removeDead();
        removeDeadEnemies();
        pullOrbsToSquad(deltaTime);

        if (squad.members.length === 0) {
            defeated = true;
            onEvent({ kind: 'defeated' });
        }
    }

    function savePositions() {
        for (const items of [squad.members, horde.enemies, combat.projectiles, orbs]) {
            savePreviousPositions(items);
        }
        for (const reinforcement of reinforcements.reinforcements) {
            reinforcement.previousZ = reinforcement.z;
        }
    }

    // Each dead enemy drops an XP orb worth its xp and adds 10 score per XP. Bosses also drop a chest worth 1–3 picks.
    function removeDeadEnemies() {
        for (let index = horde.enemies.length - 1; index >= 0; index--) {
            const { hp, x, z, definition } = horde.enemies[index]!;
            if (hp > 0) {
                continue;
            }

            dropOrb('xp', definition.xp, x, z);
            if (definition.isBoss) {
                const picks = rng.intInclusive(CHEST_PICKS.min, CHEST_PICKS.max);
                dropOrb('chest', picks, x, z);
            }

            kills++;
            score += definition.xp * SCORE_PER_XP;
            horde.removeDeadAt(index);
        }
    }

    function dropOrb(kind: Orb['kind'], amount: number, x: number, z: number) {
        orbs.push({ kind, amount, age: 0, x, z, previousX: x, previousZ: z });
    }

    // Orbs sit still for 0.25 seconds, then fly at 30 units per second to the middle of the squad and are collected on
    // arrival.
    function pullOrbsToSquad(deltaTime: number) {
        const targetZ = SQUAD_Z - squad.depth / 2;
        const pullDistance = ORB_PULL_SPEED * deltaTime;
        for (let index = orbs.length - 1; index >= 0; index--) {
            const orb = orbs[index]!;
            orb.age += deltaTime;
            if (orb.age < ORB_POP_TIME) {
                continue;
            }

            const deltaX = squad.x - orb.x;
            const deltaZ = targetZ - orb.z;
            const distance = Math.hypot(deltaX, deltaZ);
            if (distance <= pullDistance) {
                collectOrb(orb);
                swapRemove(orbs, index);
                continue;
            }

            orb.x += (deltaX / distance) * pullDistance;
            orb.z += (deltaZ / distance) * pullDistance;
        }
    }

    function collectOrb(orb: Orb) {
        onEvent({ kind: 'collected', orb });

        const levelBefore = progression.level;
        if (orb.kind === 'xp') {
            progression.addXp(orb.amount);
        } else {
            progression.grantPicks(orb.amount);
        }

        if (progression.level > levelBefore) {
            onEvent({ kind: 'leveled', level: progression.level });
        }
    }

    function chooseCard(index: number) {
        const card = progression.chooseCard(index);
        if (card?.kind === 'heal') {
            squad.healFully();
        }
        if (card) {
            squad.syncWithProgression();
        }

        return card;
    }

    return {
        squadMembers: squad.members,
        squadGroups: squad.groups,
        enemies: horde.enemies,
        projectiles: combat.projectiles,
        orbs,
        reinforcements: reinforcements.reinforcements,
        progression: progression as ProgressionView,
        get defeated() {
            return defeated;
        },
        get paused() {
            return isPaused();
        },
        // 10 per XP from kills plus 5 per full second survived.
        get score() {
            return score + Math.floor(time) * SCORE_PER_SECOND;
        },
        get kills() {
            return kills;
        },
        get time() {
            return time;
        },
        get squadX() {
            return squad.x;
        },
        get reinforcementSide() {
            return squad.reinforcementSide;
        },
        steer: squad.steer,
        chooseCard,
        setPausedByPlayer,
        tick,
    };
}
