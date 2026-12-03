import { ORB_POP_TIME, ORB_PULL_SPEED, SCORE_PER_SECOND, SCORE_PER_XP, SQUAD_Z } from '../rulebook/rules';
import type { BattleDefinition } from '../rulebook/battles';
import { CHEST_PICKS } from '../rulebook/upgrades';
import { createCombat } from './combat';
import { createDirector, createFixedWaves } from './director';
import { moveByVelocity, type Emit, type Orb } from './entities';
import { createGates } from './gates';
import { createHorde } from './horde';
import { createProgression, type Progression } from './progression';
import { createRng } from './rng';
import { createSquad } from './squad';
import { swapRemove } from '../util/swap_remove';

export interface GameOptions {
    seed: number;
    battle: BattleDefinition;
    onEvent?: Emit;
}

type ProgressionView = Pick<Progression, 'units' | 'globalUpgrades' | 'level' | 'xp' | 'xpNeeded' | 'choice'>;

export function createGame({ seed, battle, onEvent = () => {} }: GameOptions) {
    const rng = createRng(seed);
    const progression = createProgression(rng, battle.squad);
    const director = battle.waves ? createFixedWaves(rng, battle.waves) : createDirector(rng);
    const squad = createSquad(progression, onEvent);
    const gates = createGates(rng, progression, onEvent);
    const horde = createHorde(squad.members, onEvent);
    const combat = createCombat(rng, squad.members, horde.enemies, onEvent);
    const orbs: Orb[] = [];

    let over = false;
    let score = 0;
    let kills = 0;
    let time = 0;
    let suspended = false;

    function isPaused() {
        return over || suspended || progression.choice !== undefined;
    }

    function suspend(value: boolean) {
        suspended = value;
    }

    function tick(deltaTime: number) {
        if (isPaused()) {
            return;
        }

        time += deltaTime;
        director.tick(deltaTime, horde.spawn, horde.hasAdvanced);

        squad.move(deltaTime);
        if (battle.upgrades && gates.tick(deltaTime, squad.side)) {
            squad.sync();
        }
        combat.rebuild();
        combat.tickStrikes(deltaTime);
        squad.attack(deltaTime, combat);
        horde.act(deltaTime, combat);
        moveByVelocity(squad.members, deltaTime);
        moveByVelocity(horde.enemies, deltaTime);
        horde.separate(combat);
        combat.tickProjectiles(deltaTime);
        squad.resolveDeaths();
        resolveEnemies();
        tickOrbs(deltaTime);
        if (squad.members.length === 0) {
            over = true;
            onEvent({ kind: 'defeated' });
        }
    }

    function resolveEnemies() {
        for (let index = horde.enemies.length - 1; index >= 0; index--) {
            const { hp, x, z, definition } = horde.enemies[index]!;
            if (hp > 0) {
                continue;
            }

            dropOrb('xp', definition.xp, x, z);
            if (definition.boss) {
                dropOrb('chest', rng.int(CHEST_PICKS.min, CHEST_PICKS.max), x, z);
            }
            kills++;
            score += definition.xp * SCORE_PER_XP;
            horde.remove(index);
        }
    }

    function dropOrb(kind: Orb['kind'], value: number, x: number, z: number) {
        orbs.push({ kind, value, age: 0, x, z, previousX: x, previousZ: z });
    }

    function tickOrbs(deltaTime: number) {
        const targetZ = SQUAD_Z - squad.depth / 2;
        const step = ORB_PULL_SPEED * deltaTime;
        for (let index = orbs.length - 1; index >= 0; index--) {
            const orb = orbs[index]!;
            orb.previousX = orb.x;
            orb.previousZ = orb.z;
            orb.age += deltaTime;
            if (orb.age < ORB_POP_TIME) {
                continue;
            }

            const deltaX = squad.x - orb.x;
            const deltaZ = targetZ - orb.z;
            const distance = Math.hypot(deltaX, deltaZ);
            if (distance <= step) {
                collect(orb);
                swapRemove(orbs, index);
                continue;
            }

            orb.x += (deltaX / distance) * step;
            orb.z += (deltaZ / distance) * step;
        }
    }

    function collect(orb: Orb) {
        onEvent({ kind: 'collected', orb });
        if (!battle.upgrades) {
            return;
        }

        const { level } = progression;
        if (orb.kind === 'xp') {
            progression.addXp(orb.value);
        } else {
            progression.grantPicks(orb.value);
        }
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
        squadGroups: squad.groups,
        enemies: horde.enemies,
        projectiles: combat.projectiles,
        orbs,
        gates: gates.gates,
        progression: progression as ProgressionView,
        get over() {
            return over;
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
        get gateSide() {
            return squad.side;
        },
        steer: squad.steer,
        choose,
        suspend,
        tick,
    };
}

export type Game = ReturnType<typeof createGame>;
