import {
    LEAK_Z,
    ORB_FALL_SPEED,
    PICKUP_RADIUS,
    SCORE_PER_SECOND,
    SCORE_PER_XP,
    SQUAD_Z,
    START_LIVES,
} from '@/rulebook/rules';
import type { SquadUnitId } from '@/rulebook/squad';
import { CHEST_PICKS } from '@/rulebook/upgrades';
import { createCombat } from '@/sim/combat';
import { createDirector } from '@/sim/director';
import { advance, type Emit, type Orb } from '@/sim/entities';
import { createHorde } from '@/sim/horde';
import { createProgression, type Progression } from '@/sim/progression';
import { createRng } from '@/sim/rng';
import { createSquad } from '@/sim/squad';
import { removeAt } from '@/util/remove_at';

export interface GameOptions {
    seed: number;
    startingUnit: SquadUnitId;
    onEvent?: Emit;
}

type ProgressionView = Pick<Progression, 'units' | 'globals' | 'level' | 'xp' | 'xpNeeded' | 'choice'>;

export function createGame({ seed, startingUnit, onEvent = () => {} }: GameOptions) {
    const rng = createRng(seed);
    const progression = createProgression(rng, startingUnit);
    const director = createDirector(rng);
    const squad = createSquad(progression, onEvent);
    const horde = createHorde(onEvent);
    const combat = createCombat(rng, squad.members, horde.enemies, onEvent);
    const orbs: Orb[] = [];

    let lives = START_LIVES;
    let score = 0;
    let kills = 0;
    let time = 0;

    function isPaused() {
        return lives <= 0 || progression.choice !== undefined;
    }

    function tick(deltaTime: number) {
        if (isPaused()) {
            return;
        }

        time += deltaTime;
        director.tick(deltaTime, horde.enemies.length, horde.spawn);

        squad.move(deltaTime);
        combat.rebuild();
        combat.tickStrikes(deltaTime);
        squad.attack(deltaTime, combat);
        horde.act(deltaTime, combat);
        advance(squad.members, deltaTime);
        advance(horde.enemies, deltaTime);
        horde.separate(combat);
        combat.tickProjectiles(deltaTime);
        squad.resolveDeaths();
        resolveEnemies();
        tickOrbs(deltaTime);
    }

    function resolveEnemies() {
        let lost = 0;
        for (let index = horde.enemies.length - 1; index >= 0; index--) {
            const { hp, x, z, definition } = horde.enemies[index]!;
            if (hp <= 0) {
                orbs.push({ kind: 'xp', value: definition.xp, x, z, previousZ: z });
                if (definition.boss) {
                    orbs.push({ kind: 'chest', value: rng.int(CHEST_PICKS.min, CHEST_PICKS.max), x, z, previousZ: z });
                }
                kills++;
                score += definition.xp * SCORE_PER_XP;
                horde.remove(index, 'died');
            } else if (z < LEAK_Z) {
                lost += definition.leakCost;
                horde.remove(index, 'removed');
            }
        }
        if (lost === 0) {
            return;
        }

        lives = Math.max(0, lives - lost);
        onEvent({ kind: 'leaked', cost: lost });
        if (lives > 0) {
            for (let index = horde.enemies.length - 1; index >= 0; index--) {
                horde.remove(index, 'removed');
            }
            combat.dropEnemyProjectiles();
        }
    }

    function tickOrbs(deltaTime: number) {
        const reach = PICKUP_RADIUS * squad.pickupRadiusMultiplier;
        const side = squad.halfWidth + reach;
        for (let index = orbs.length - 1; index >= 0; index--) {
            const orb = orbs[index]!;
            orb.previousZ = orb.z;
            orb.z -= ORB_FALL_SPEED * deltaTime;
            const collected =
                Math.abs(orb.x - squad.x) <= side && orb.z <= SQUAD_Z + reach && orb.z >= SQUAD_Z - squad.depth - reach;
            if (collected) {
                collect(orb);
            }
            if (collected || orb.z < LEAK_Z) {
                removeAt(orbs, index);
            }
        }
    }

    function collect(orb: Orb) {
        const { level } = progression;
        if (orb.kind === 'xp') {
            progression.addXp(orb.value);
        } else {
            progression.grantPicks(orb.value);
        }

        onEvent({ kind: 'collected', orb });
        if (progression.level > level) {
            onEvent({ kind: 'leveled', level: progression.level });
        }
    }

    function choose(index: number) {
        const card = progression.choose(index);
        if (card?.kind === 'heal') {
            squad.heal();
        }
        if (card) {
            squad.sync();
        }
        return card;
    }

    return {
        squad: squad.members,
        enemies: horde.enemies,
        projectiles: combat.projectiles,
        orbs,
        progression: progression as ProgressionView,
        get lives() {
            return lives;
        },
        get over() {
            return lives <= 0;
        },
        get paused() {
            return isPaused();
        },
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
        steer: squad.steer,
        choose,
        tick,
    };
}

export type Game = ReturnType<typeof createGame>;
