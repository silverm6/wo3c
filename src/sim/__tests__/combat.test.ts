import { describe, expect, it } from 'vitest';
import { STRIKE_POINT, swingTime } from '@/rulebook/combat';
import { enemyScaling } from '@/rulebook/difficulty';
import { MAX_SQUAD_BODIES } from '@/rulebook/gates';
import { BOUNCE_FALLOFF, RANGED_STANDOFF, SPAWN_Z, SQUAD_Z } from '@/rulebook/rules';
import { advance } from '@/sim/entities';
import type { SquadUnitId } from '@/rulebook/squad';
import { createCombat } from '@/sim/combat';
import type { SimEvent } from '@/sim/entities';
import { createHorde } from '@/sim/horde';
import { createProgression } from '@/sim/progression';
import { createRng } from '@/sim/rng';
import { createSquad } from '@/sim/squad';

const DT = 1 / 30;
const EASY_SCALING = enemyScaling(0);

function setup(unit: SquadUnitId) {
    const hits: Extract<SimEvent, { kind: 'hit' }>[] = [];
    const emit = (event: SimEvent) => {
        if (event.kind === 'hit') {
            hits.push(event);
        }
    };
    const rng = createRng(1);
    const progression = createProgression(rng, unit);
    const squad = createSquad(progression, emit);
    const horde = createHorde(squad.members, emit);
    const combat = createCombat(rng, squad.members, horde.enemies, emit);

    function fly(seconds: number) {
        for (let n = 0; n < seconds / DT; n++) {
            combat.rebuild();
            combat.tickStrikes(DT);
            combat.tickProjectiles(DT);
        }
    }

    function march(seconds: number) {
        for (let n = 0; n < seconds / DT; n++) {
            squad.move(DT);
            combat.rebuild();
            horde.act(DT, combat);
            advance(squad.members, DT);
            advance(horde.enemies, DT);
        }
    }

    return { member: squad.members[0]!, progression, squad, horde, combat, hits, fly, march };
}

describe('createCombat', () => {
    it('lets ranged units in the back rows reach enemies at the line', () => {
        const { progression, squad, horde, combat, march } = setup('archers');
        progression.enlist('archers', MAX_SQUAD_BODIES - progression.bodies);
        squad.sync();
        march(3);
        horde.spawn('abomination', 0, SQUAD_Z + 1, EASY_SCALING, 1);
        combat.rebuild();
        squad.attack(DT, combat);

        const backRow = Math.min(...squad.members.map((member) => member.z));
        expect(SQUAD_Z + 1 - backRow).toBeGreaterThan(squad.members[0]!.stats.range);
        expect(squad.members.every((member) => member.strike !== undefined)).toBe(true);
    });

    it('stops a ranged enemy at its standoff from the squad', () => {
        const { member, horde, combat, march } = setup('footmen');
        horde.spawn('ranger', 0, SPAWN_Z, EASY_SCALING, 1);
        combat.rebuild();
        march(20);

        const ranger = horde.enemies[0]!;
        const gap = Math.hypot(ranger.x - member.x, ranger.z - member.z) - ranger.stats.radius - member.stats.radius;
        expect(gap).toBeGreaterThan(ranger.stats.range * RANGED_STANDOFF * 0.95);
        expect(gap).toBeLessThan(ranger.stats.range);
    });

    it('keeps a homing projectile on its target when another enemy is removed', () => {
        const { member, horde, combat, fly } = setup('archers');
        horde.spawn('grunt', 3, 4, EASY_SCALING, 1);
        horde.spawn('grunt', 0, 5, EASY_SCALING, 1);
        const target = horde.enemies[1]!;
        const full = target.hp;

        combat.rebuild();
        combat.attack(member, target);
        horde.enemies[0]!.hp = 0;
        horde.remove(0);
        fly(1);

        expect(horde.enemies).toEqual([target]);
        expect(target.hp).toBeLessThan(full);
        expect(combat.projectiles).toHaveLength(0);
    });

    it('drops the hit when the target is gone before the projectile lands', () => {
        const { member, horde, combat, hits, fly } = setup('archers');
        horde.spawn('grunt', 0, 5, EASY_SCALING, 1);
        combat.rebuild();
        combat.attack(member, horde.enemies[0]!);
        horde.enemies[0]!.hp = 0;
        horde.remove(0);
        fly(1);

        expect(hits).toHaveLength(0);
        expect(combat.projectiles).toHaveLength(0);
    });

    it('hits each enemy once with a pass-through projectile', () => {
        const { member, horde, combat, hits, fly } = setup('archers');
        member.stats = { ...member.stats, passThrough: 5 };
        for (const z of [2, 2.4, 2.8, 3.2]) {
            horde.spawn('abomination', 0, z, EASY_SCALING, 1);
        }

        combat.rebuild();
        combat.attack(member, horde.enemies[0]!);
        fly(1);

        expect(hits).toHaveLength(4);
        expect(new Set(hits.map((event) => event.unit))).toEqual(new Set(horde.enemies));
    });

    it('bounces to fresh targets and weakens with each bounce', () => {
        const { member, horde, combat, hits, fly } = setup('huntresses');
        for (const x of [0, 1.5, 3]) {
            horde.spawn('abomination', x, 4, EASY_SCALING, 1);
        }

        combat.rebuild();
        combat.attack(member, horde.enemies[0]!);
        fly(2);

        expect(hits.map((event) => event.unit)).toEqual([...horde.enemies]);
        expect(hits[1]!.amount).toBeCloseTo(hits[0]!.amount * BOUNCE_FALLOFF);
        expect(hits[2]!.amount).toBeCloseTo(hits[1]!.amount * BOUNCE_FALLOFF);
    });

    it('splashes enemies around the primary target', () => {
        const { member, horde, combat, hits, fly } = setup('giants');
        horde.spawn('grunt', 0, 5, EASY_SCALING, 1);
        horde.spawn('grunt', 0.8, 5, EASY_SCALING, 1);
        horde.spawn('grunt', 5, 5, EASY_SCALING, 1);

        combat.rebuild();
        combat.attack(member, horde.enemies[0]!);
        fly(2);

        expect(new Set(hits.map((event) => event.unit))).toEqual(new Set(horde.enemies.slice(0, 2)));
    });

    it('lands a melee hit partway through the swing, not when it starts', () => {
        const { member, horde, combat, hits, fly } = setup('footmen');
        horde.spawn('abomination', 0, 0.5, EASY_SCALING, 1);
        combat.rebuild();
        combat.attack(member, horde.enemies[0]!);
        const windup = swingTime(member.stats) * STRIKE_POINT;

        fly(windup - 2 * DT);
        expect(hits).toHaveLength(0);

        fly(4 * DT);
        expect(hits).toHaveLength(1);
    });

    it('cancels the strike of a unit that dies mid-swing', () => {
        const { member, horde, combat, hits, fly } = setup('footmen');
        horde.spawn('abomination', 0, 0.5, EASY_SCALING, 1);
        combat.rebuild();
        combat.attack(member, horde.enemies[0]!);
        member.alive = false;
        fly(1);

        expect(hits).toHaveLength(0);
        expect(member.strike).toBeUndefined();
    });

    it('lets melee units target flyers', () => {
        const { horde, combat, member } = setup('footmen');
        horde.spawn('gryphon', 0, 0.5, EASY_SCALING, 1);
        combat.rebuild();
        expect(combat.findTarget(member, 5)).toBe(horde.enemies[0]);
    });
});
