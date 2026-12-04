import { describe, expect, it } from 'vitest';
import {
    CHAIN_DAMAGE_RATIO,
    SPLASH_LIFESTEAL_SHARE,
    STRIKE_SWING_FRACTION,
    effectiveSwingTime,
} from '../../rulebook/combat';
import { enemyScaling } from '../../rulebook/difficulty';
import { MAX_SQUAD_BODIES } from '../../rulebook/gates';
import { ENEMIES } from '../../rulebook/enemies';
import {
    BOUNCE_FALLOFF,
    ENEMY_SPEED_SCALE,
    RANGED_STANDOFF_RATIO,
    RETARGET_RANGE,
    SPAWN_Z,
    SQUAD_Z,
} from '../../rulebook/rules';
import { groupMaxHp, moveByVelocity } from '../entities';
import { SQUAD_UNITS, type SquadUnitId } from '../../rulebook/squad';
import { createCombat } from '../combat';
import type { Enemy, SimEvent } from '../entities';
import { createHorde } from '../horde';
import { createProgression } from '../progression';
import { createRng } from '../rng';
import { createSquad } from '../squad';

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
    const progression = createProgression(rng, { [unit]: SQUAD_UNITS[unit].bodiesPerPick });
    const squad = createSquad(progression, emit);
    const horde = createHorde(squad.members, emit);
    const combat = createCombat(rng, squad.members, horde.enemies, emit);

    function fly(seconds: number) {
        for (let n = 0; n < seconds / DT; n++) {
            combat.rebuildGrids();
            combat.tickStrikes(DT);
            combat.tickProjectiles(DT);
        }
    }

    function march(seconds: number) {
        for (let n = 0; n < seconds / DT; n++) {
            squad.moveTowardFormation(DT);
            combat.rebuildGrids();
            horde.chaseAndAttack(DT, combat);
            moveByVelocity(squad.members, DT);
            moveByVelocity(horde.enemies, DT);
        }
    }

    return { member: squad.members[0]!, progression, squad, horde, combat, hits, fly, march };
}

describe('createCombat', () => {
    it('lets ranged units in the back rows reach enemies at the line', () => {
        const { progression, squad, horde, combat, march } = setup('archers');
        progression.enlist('archers', MAX_SQUAD_BODIES - progression.totalBodies);
        squad.syncWithProgression();
        march(3);
        horde.spawn('abomination', 0, SQUAD_Z + 1, EASY_SCALING, 1);
        combat.rebuildGrids();
        squad.attackNearestEnemies(DT, combat);

        const memberZs = squad.members.map((member) => member.z);
        const backRow = Math.min(...memberZs);
        expect(SQUAD_Z + 1 - backRow).toBeGreaterThan(squad.members[0]!.stats.range);
        expect(squad.members.every((member) => member.pendingStrike !== undefined)).toBe(true);
    });

    it('stops a ranged enemy at its standoff from the squad', () => {
        const { member, horde, combat, march } = setup('footmen');
        horde.spawn('ranger', 0, SPAWN_Z, EASY_SCALING, 1);
        combat.rebuildGrids();
        march(20);

        const ranger = horde.enemies[0]!;
        const gap = Math.hypot(ranger.x - member.x, ranger.z - member.z) - ranger.stats.radius - member.stats.radius;
        expect(gap).toBeGreaterThan(ranger.stats.range * RANGED_STANDOFF_RATIO * 0.95);
        expect(gap).toBeLessThan(ranger.stats.range);
    });

    it('moves enemies at their scaled move speed', () => {
        const { horde, march } = setup('archers');
        horde.spawn('grunt', 0, SPAWN_Z, EASY_SCALING, 1);
        const enemy = horde.enemies[0]!;

        march(1);

        const travelled = Math.hypot(enemy.x, SPAWN_Z - enemy.z);
        expect(travelled).toBeCloseTo(ENEMIES.grunt.stats.moveSpeed * ENEMY_SPEED_SCALE, 1);
    });

    it('keeps a homing projectile on its target when another enemy is removed', () => {
        const { member, horde, combat, fly } = setup('archers');
        horde.spawn('grunt', 3, 4, EASY_SCALING, 1);
        horde.spawn('grunt', 0, 5, EASY_SCALING, 1);
        const target = horde.enemies[1]!;
        const full = target.hp;

        combat.rebuildGrids();
        combat.startAttack(member, target);
        horde.enemies[0]!.hp = 0;
        horde.removeDeadAt(0);
        fly(1);

        expect(horde.enemies).toEqual([target]);
        expect(target.hp).toBeLessThan(full);
        expect(combat.projectiles).toHaveLength(0);
    });

    it('drops a glaive when its target is gone and no other enemy is near it', () => {
        const { member, horde, combat, hits, fly } = setup('huntresses');
        horde.spawn('grunt', 0, 5, EASY_SCALING, 1);
        horde.spawn('grunt', 0, 5 + RETARGET_RANGE + 2, EASY_SCALING, 1);
        combat.rebuildGrids();
        combat.startAttack(member, horde.enemies[0]!);
        horde.enemies[0]!.hp = 0;
        horde.removeDeadAt(0);
        fly(1);

        expect(hits).toHaveLength(0);
        expect(combat.projectiles).toHaveLength(0);
    });

    it('aims a glaive at an enemy near its target when the target falls during the windup', () => {
        const { member, horde, combat, hits, fly } = setup('huntresses');
        horde.spawn('grunt', 0, 5, EASY_SCALING, 1);
        horde.spawn('grunt', 1, 5, EASY_SCALING, 1);
        const neighbor = horde.enemies[1]!;
        combat.rebuildGrids();
        combat.startAttack(member, horde.enemies[0]!);
        horde.enemies[0]!.hp = 0;
        horde.removeDeadAt(0);
        fly(1);

        const hitUnits = hits.map((event) => event.target);
        expect(hitUnits).toEqual([neighbor]);
        expect(combat.projectiles).toHaveLength(0);
    });

    it('looks for a new glaive target where the old one fell, not where the swing started', () => {
        const { member, horde, combat, hits, fly } = setup('huntresses');
        horde.spawn('grunt', 0, 5, EASY_SCALING, 1);
        horde.spawn('grunt', RETARGET_RANGE + 2, 5, EASY_SCALING, 1);
        const [target, neighbor] = horde.enemies as [Enemy, Enemy];
        combat.rebuildGrids();
        combat.startAttack(member, target);
        target.x = RETARGET_RANGE + 1;
        fly(2 * DT);
        target.hp = 0;
        horde.removeDeadAt(0);
        fly(1);

        const hitUnits = hits.map((event) => event.target);
        expect(hitUnits).toEqual([neighbor]);
    });

    it('redirects a glaive in flight to an enemy near its fallen target', () => {
        const { member, horde, combat, hits, fly } = setup('huntresses');
        horde.spawn('grunt', 0, 5, EASY_SCALING, 1);
        horde.spawn('grunt', 1, 5, EASY_SCALING, 1);
        const neighbor = horde.enemies[1]!;
        combat.rebuildGrids();
        combat.startAttack(member, horde.enemies[0]!);
        fly(effectiveSwingTime(member.stats) * STRIKE_SWING_FRACTION + 2 * DT);
        expect(combat.projectiles).toHaveLength(1);

        horde.enemies[0]!.hp = 0;
        horde.removeDeadAt(0);
        fly(1);

        const hitUnits = hits.map((event) => event.target);
        expect(hitUnits).toEqual([neighbor]);
        expect(combat.projectiles).toHaveLength(0);
    });

    it('lets an arrow fall where its target died instead of switching to a neighbor', () => {
        const { member, horde, combat, hits, fly } = setup('archers');
        horde.spawn('grunt', 0, 5, EASY_SCALING, 1);
        horde.spawn('grunt', 1, 5, EASY_SCALING, 1);
        combat.rebuildGrids();
        combat.startAttack(member, horde.enemies[0]!);
        fly(effectiveSwingTime(member.stats) * STRIKE_SWING_FRACTION + 2 * DT);
        horde.enemies[0]!.hp = 0;
        horde.removeDeadAt(0);
        fly(1);

        expect(hits).toHaveLength(0);
        expect(combat.projectiles).toHaveLength(0);
    });

    it('hits each enemy once with a pass-through projectile', () => {
        const { member, horde, combat, hits, fly } = setup('archers');
        member.stats = { ...member.stats, pierceCount: 5 };
        for (const z of [2, 2.4, 2.8, 3.2]) {
            horde.spawn('abomination', 0, z, EASY_SCALING, 1);
        }

        combat.rebuildGrids();
        combat.startAttack(member, horde.enemies[0]!);
        fly(1);

        expect(hits).toHaveLength(4);
        const hitUnits = hits.map((event) => event.target);
        const uniqueHitUnits = new Set(hitUnits);
        const enemies = new Set(horde.enemies);
        expect(uniqueHitUnits).toEqual(enemies);
    });

    it('bounces to fresh targets and weakens with each bounce', () => {
        const { member, horde, combat, hits, fly } = setup('huntresses');
        for (const x of [0, 1.5, 3]) {
            horde.spawn('abomination', x, 4, EASY_SCALING, 1);
        }

        combat.rebuildGrids();
        combat.startAttack(member, horde.enemies[0]!);
        fly(2);

        const hitUnits = hits.map((event) => event.target);
        expect(hitUnits).toEqual(horde.enemies);
        expect(hits[1]!.amount).toBeCloseTo(hits[0]!.amount * BOUNCE_FALLOFF);
        expect(hits[2]!.amount).toBeCloseTo(hits[1]!.amount * BOUNCE_FALLOFF);
    });

    it('splashes enemies around the primary target', () => {
        const { member, horde, combat, hits, fly } = setup('giants');
        horde.spawn('grunt', 0, 5, EASY_SCALING, 1);
        horde.spawn('grunt', 0.8, 5, EASY_SCALING, 1);
        horde.spawn('grunt', 5, 5, EASY_SCALING, 1);

        combat.rebuildGrids();
        combat.startAttack(member, horde.enemies[0]!);
        fly(2);

        const hitUnits = hits.map((event) => event.target);
        const uniqueHitUnits = new Set(hitUnits);
        const nearby = horde.enemies.slice(0, 2);
        const splashed = new Set(nearby);
        expect(uniqueHitUnits).toEqual(splashed);
    });

    it('lands a melee hit partway through the swing, not when it starts', () => {
        const { member, horde, combat, hits, fly } = setup('footmen');
        horde.spawn('abomination', 0, 0.5, EASY_SCALING, 1);
        combat.rebuildGrids();
        combat.startAttack(member, horde.enemies[0]!);
        const windup = effectiveSwingTime(member.stats) * STRIKE_SWING_FRACTION;

        fly(windup - 2 * DT);
        expect(hits).toHaveLength(0);

        fly(4 * DT);
        expect(hits).toHaveLength(1);
    });

    it('cancels the strike of a unit that dies mid-swing', () => {
        const { member, horde, combat, hits, fly } = setup('footmen');
        horde.spawn('abomination', 0, 0.5, EASY_SCALING, 1);
        combat.rebuildGrids();
        combat.startAttack(member, horde.enemies[0]!);
        member.alive = false;
        fly(1);

        expect(hits).toHaveLength(0);
        expect(member.pendingStrike).toBeUndefined();
    });

    it('heals from splash at a reduced share, never more than the main hit heals', () => {
        const { member, horde, combat, hits, fly } = setup('knights');
        member.stats = { ...member.stats, lifesteal: 0.5 };
        member.group.hp = 1;
        horde.spawn('grunt', member.x, member.z + 1, EASY_SCALING, 1);
        const primary = horde.enemies[0]!;
        for (const [offsetX, offsetZ] of [
            [0.5, 0],
            [-0.5, 0],
            [0, 0.5],
            [0.4, 0.4],
            [-0.4, 0.4],
        ]) {
            horde.spawn('grunt', primary.x + offsetX!, primary.z + offsetZ!, EASY_SCALING, 1);
        }

        combat.rebuildGrids();
        combat.startAttack(member, primary);
        fly(2);

        const primaryDealt = hits.find((event) => event.target === primary)!.amount;
        const splashHits = hits.filter((event) => event.target !== primary);
        const splashDealt = splashHits.reduce((total, event) => total + event.amount, 0);
        const expected = 0.5 * (primaryDealt + Math.min(splashDealt * SPLASH_LIFESTEAL_SHARE, primaryDealt));
        expect(splashHits.length).toBeGreaterThan(3);
        expect(member.group.hp - 1).toBeCloseTo(expected);
        expect(member.group.hp - 1).toBeLessThanOrEqual(0.5 * primaryDealt * 2 + 1e-9);
    });

    it('reflects part of a melee hit back onto the attacker', () => {
        const { member, horde, combat, hits, fly } = setup('footmen');
        member.stats = { ...member.stats, thorns: 0.5 };
        horde.spawn('grunt', member.x, member.z + 0.8, EASY_SCALING, 1);
        const grunt = horde.enemies[0]!;
        combat.rebuildGrids();
        combat.startAttack(grunt, member);
        fly(2);

        const taken = hits.find((event) => event.target === member)!.amount;
        const reflected = hits.find((event) => event.target === grunt)!.amount;
        expect(reflected).toBeCloseTo(taken * 0.5);
    });

    it('executes a wounded enemy below the threshold but never a boss', () => {
        const { squad, horde, combat, fly } = setup('footmen');
        const [first, second] = squad.members;
        for (const footman of squad.members) {
            footman.stats = { ...footman.stats, executeThreshold: 0.25 };
        }
        horde.spawn('abomination', first!.x, first!.z + 1, EASY_SCALING, 1);
        horde.spawn('pit_lord', second!.x + 3, second!.z + 1, EASY_SCALING, 2);
        const [abomination, boss] = horde.enemies;
        abomination!.hp = abomination!.stats.hp * 0.2;
        boss!.hp = boss!.stats.hp * 0.05;
        const bossHpBefore = boss!.hp;

        combat.rebuildGrids();
        combat.startAttack(first!, abomination!);
        combat.startAttack(second!, boss!);
        fly(2);

        expect(abomination!.hp).toBeLessThanOrEqual(0);
        expect(boss!.hp).toBeGreaterThan(0);
        expect(boss!.hp).toBeLessThan(bossHpBefore);
    });

    it('blasts nearby enemies when an enemy is slain', () => {
        const { member, horde, combat, fly } = setup('footmen');
        member.stats = { ...member.stats, deathBurst: 0.5 };
        horde.spawn('grunt', member.x, member.z + 1, EASY_SCALING, 1);
        horde.spawn('abomination', member.x + 1, member.z + 1, EASY_SCALING, 1);
        horde.spawn('abomination', member.x + 5, member.z + 1, EASY_SCALING, 1);
        const [slain, near, far] = horde.enemies;
        slain!.hp = 1;
        const nearHp = near!.hp;
        const farHp = far!.hp;

        combat.rebuildGrids();
        combat.startAttack(member, slain!);
        fly(2);

        expect(near!.hp).toBeCloseTo(nearHp - slain!.stats.hp * 0.5);
        expect(far!.hp).toBe(farHp);
    });

    it('arcs lightning from the target to a nearby enemy', () => {
        const { member, horde, combat, hits, fly } = setup('footmen');
        member.stats = { ...member.stats, chainChance: 1 };
        horde.spawn('abomination', member.x, member.z + 1, EASY_SCALING, 1);
        horde.spawn('abomination', member.x + 1.5, member.z + 1, EASY_SCALING, 1);
        const neighbor = horde.enemies[1]!;

        combat.rebuildGrids();
        combat.startAttack(member, horde.enemies[0]!);
        fly(2);

        const arc = hits.find((event) => event.target === neighbor)!;
        expect(arc.amount).toBeCloseTo(member.stats.damage * CHAIN_DAMAGE_RATIO);
    });

    it('fires an extra shot at an enemy near the target', () => {
        const { member, horde, combat, hits, fly } = setup('archers');
        member.stats = { ...member.stats, multishotChance: 1 };
        horde.spawn('abomination', 0, 5, EASY_SCALING, 1);
        horde.spawn('abomination', 1.5, 5, EASY_SCALING, 1);

        combat.rebuildGrids();
        combat.startAttack(member, horde.enemies[0]!);
        fly(2);

        const hitTargets = hits.map((event) => event.target);
        const uniqueHitTargets = new Set(hitTargets);
        const both = new Set(horde.enemies);
        expect(uniqueHitTargets).toEqual(both);
    });

    it('hits harder as the unit type loses health', () => {
        const { member, horde, combat } = setup('footmen');
        member.stats = { ...member.stats, frenzy: 1 };
        horde.spawn('abomination', member.x, member.z + 1, EASY_SCALING, 1);
        member.group.hp = groupMaxHp(member.group) / 2;

        combat.rebuildGrids();
        combat.startAttack(member, horde.enemies[0]!);

        expect(member.pendingStrike!.damage).toBeCloseTo(member.stats.damage * 1.5);
    });

    it('lets melee units target flyers', () => {
        const { horde, combat, member } = setup('footmen');
        horde.spawn('gryphon', 0, 0.5, EASY_SCALING, 1);
        combat.rebuildGrids();
        expect(combat.findTarget(member, 5)).toBe(horde.enemies[0]);
    });
});
