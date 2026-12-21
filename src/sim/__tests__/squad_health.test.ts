import { describe, expect, it } from 'vitest';
import { groupMaxHp, countLiving, healGroup, damageUnit } from '../entities';
import { createProgression } from '../progression';
import { createRng } from '../rng';
import { createSquad } from '../squad';

describe('pooled squad health', () => {
    it('shares one pool across every troop of a unit type', () => {
        const { group, troopHp } = archers();

        expect(group.members).toHaveLength(3);

        const maxHp = groupMaxHp(group);

        expect(group.hp).toBeCloseTo(3 * troopHp);
        expect(maxHp).toBeCloseTo(3 * troopHp);
    });

    it('kills one troop each time a full troop of health is lost, and rescales the bar to the rest', () => {
        const { squad, group, troopHp } = archers();
        const [first, second, third] = group.members;

        damageUnit(second!, troopHp * 0.9);
        const livingAfterGraze = countLiving(group);

        expect(livingAfterGraze).toBe(3);

        damageUnit(second!, troopHp * 0.1);
        const livingAfterKill = countLiving(group);

        expect(second!.alive).toBe(false);
        expect(livingAfterKill).toBe(2);
        expect(group.hp / groupMaxHp(group)).toBeCloseTo(1);

        squad.removeDead();

        expect(group.members).toEqual([first, third]);

        damageUnit(first!, troopHp);

        expect(first!.alive).toBe(false);
        expect(third!.alive).toBe(true);
        expect(group.hp / groupMaxHp(group)).toBeCloseTo(1);
    });

    it('kills extra troops when one hit takes more than a full troop of health', () => {
        const { group, troopHp } = archers();

        damageUnit(group.members[0]!, troopHp * 2.5);
        const living = countLiving(group);

        expect(living).toBe(1);
        expect(group.hp / groupMaxHp(group)).toBeCloseTo(0.5);
    });

    it('never heals past the living troops or brings the dead back', () => {
        const { group, troopHp } = archers();

        damageUnit(group.members[0]!, troopHp);
        healGroup(group, troopHp * 5);
        const living = countLiving(group);

        expect(living).toBe(2);
        expect(group.hp).toBeCloseTo(2 * troopHp);
    });

    it('adds a full troop of health for each reinforcement', () => {
        const { squad, group, troopHp } = archers();

        damageUnit(group.members[0]!, troopHp * 0.5);
        squad.enlist('archers', 3);
        const living = countLiving(group);
        const troops = squad.troopCount('archers');

        expect(living).toBe(6);
        expect(troops).toBe(6);
        expect(group.hp).toBeCloseTo(5.5 * troopHp);
    });

    it('counts only the troops left after some of them die', () => {
        const { squad, group, troopHp } = archers();

        damageUnit(group.members[0]!, troopHp);
        squad.removeDead();
        const troops = squad.troopCount('archers');

        expect(troops).toBe(2);
        expect(squad.members).toHaveLength(2);
    });

    it('brings a wiped-out unit type back at full health with its upgrades', () => {
        const { squad, group, troopHp } = archers();
        group.ownedUnit.perkBonus.hp = 1;
        squad.refreshStats();

        damageUnit(group.members[0]!, Infinity);
        squad.removeDead();
        const troopsAfterWipe = squad.troopCount('archers');

        expect(troopsAfterWipe).toBe(0);

        squad.enlist('archers', 2);
        const troopsAfterReturn = squad.troopCount('archers');
        const maxHp = groupMaxHp(group);

        expect(troopsAfterReturn).toBe(2);
        expect(squad.groups).toEqual([group]);
        expect(squad.members[0]!.stats.hp).toBeCloseTo(2 * troopHp);
        expect(maxHp).toBeCloseTo(4 * troopHp);
        expect(group.hp).toBeCloseTo(maxHp);
    });

    it('gives every troop the trained stats and keeps the health percentage', () => {
        const { squad, group, troopHp } = archers();
        damageUnit(group.members[0]!, troopHp * 0.5);
        const fractionBefore = group.hp / groupMaxHp(group);

        group.ownedUnit.perkBonus.hp = 1;
        squad.refreshStats();

        const allShareStats = group.members.every((member) => member.stats === group.stats);

        expect(group.stats.hp).toBeCloseTo(2 * troopHp);
        expect(allShareStats).toBe(true);
        expect(group.hp / groupMaxHp(group)).toBeCloseTo(fractionBefore);
    });
});

function archers() {
    const rng = createRng(1);
    const progression = createProgression(rng);
    const squad = createSquad(progression, { archers: 3 }, () => {});
    const group = squad.groups[0]!;

    return { squad, group, troopHp: group.stats.hp };
}
