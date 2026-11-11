import {
    LEAK_Z,
    ORB_FALL_SPEED,
    PICKUP_RADIUS,
    SCORE_PER_WAVE,
    SCORE_PER_XP,
    SQUAD_Z,
    START_LIVES,
} from '@/rulebook/rules';
import type { SquadUnitId } from '@/rulebook/squad';
import { CHEST_PICKS } from '@/rulebook/upgrades';
import { createCombat } from '@/sim/combat';
import { createDirector } from '@/sim/director';
import { advance, removeAt, type Emit, type Orb } from '@/sim/entities';
import { createHorde } from '@/sim/horde';
import { createProgression, type Progression } from '@/sim/progression';
import { createRng } from '@/sim/rng';
import { createSquad } from '@/sim/squad';

export interface GameOptions {
    seed: number;
    startingUnit?: SquadUnitId;
    onEvent?: Emit;
}

type ProgressionView = Pick<Progression, 'units' | 'globals' | 'charges' | 'level' | 'xp' | 'xpNeeded' | 'choice'>;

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
    let leaks = 0;
    let time = 0;

    function tick(deltaTime: number) {
        if (lives <= 0 || progression.choice) {
            return;
        }

        time += deltaTime;
        if (director.tick(deltaTime, horde.spawn)) {
            score += SCORE_PER_WAVE * (director.wave - 1);
        }

        squad.move(deltaTime);
        combat.rebuild();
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
        for (let enemyIndex = horde.enemies.length - 1; enemyIndex >= 0; enemyIndex--) {
            const { hp, x, z, definition } = horde.enemies[enemyIndex]!;
            if (hp <= 0) {
                orbs.push({ kind: 'xp', value: definition.xp, x, z, previousZ: z });
                if (definition.boss) {
                    orbs.push({ kind: 'chest', value: rng.int(CHEST_PICKS.min, CHEST_PICKS.max), x, z, previousZ: z });
                }
                kills++;
                score += definition.xp * SCORE_PER_XP;
                horde.remove(enemyIndex, 'died');
            } else if (z < LEAK_Z) {
                lost += definition.leakCost;
                leaks++;
                horde.remove(enemyIndex, 'removed');
            }
        }
        if (lost === 0) {
            return;
        }

        lives = Math.max(0, lives - lost);
        if (lives > 0) {
            for (let enemyIndex = horde.enemies.length - 1; enemyIndex >= 0; enemyIndex--) {
                horde.remove(enemyIndex, 'removed');
            }
            combat.dropEnemyProjectiles();
        }
    }

    function tickOrbs(deltaTime: number) {
        const reach = PICKUP_RADIUS * squad.pickupRadiusMultiplier;
        const side = squad.halfWidth + reach;
        for (let enemyIndex = orbs.length - 1; enemyIndex >= 0; enemyIndex--) {
            const orb = orbs[enemyIndex]!;
            orb.previousZ = orb.z;
            orb.z -= ORB_FALL_SPEED * deltaTime;
            const collected =
                Math.abs(orb.x - squad.x) <= side && orb.z <= SQUAD_Z + reach && orb.z >= SQUAD_Z - squad.depth - reach;
            if (collected && orb.kind === 'xp') {
                progression.addXp(orb.value);
            } else if (collected) {
                progression.grantPicks(orb.value);
            }
            if (collected || orb.z < LEAK_Z) {
                removeAt(orbs, enemyIndex);
            }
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
        orbs: orbs as Orb[],
        progression: progression as ProgressionView,
        get squadX() {
            return squad.x;
        },
        get squadHalfWidth() {
            return squad.halfWidth;
        },
        get wave() {
            return director.wave;
        },
        get theme() {
            return director.theme;
        },
        get nextTheme() {
            return director.nextTheme;
        },
        get waveTimeLeft() {
            return director.timeLeft;
        },
        get lives() {
            return lives;
        },
        get over() {
            return lives <= 0;
        },
        get score() {
            return score;
        },
        get kills() {
            return kills;
        },
        get leaks() {
            return leaks;
        },
        get time() {
            return time;
        },
        steer: squad.steer,
        choose,
        reroll: progression.reroll,
        skip: progression.skip,
        banish: progression.banish,
        tick,
    };
}

export type Game = ReturnType<typeof createGame>;
