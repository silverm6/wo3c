import { describe, expect, it } from 'vitest';
import { groupMaxHp, countLiving, healUnit, damageUnit } from '../entities';
import { createProgression } from '../progression';
import { createRng } from '../rng';
import { createSquad } from '../squad';

function archers() {
    const rng = createRng(1);
    const progression = createProgression(rng, { archers: 3 });
    const squad = createSquad(progression, () => {});
    const group = squad.groups[0]!;

    return { squad, group, body: group.hpPerBody };
}

describe('pooled squad health', () => {
    it('shares one pool across every body of a unit type', () => {
        const { group, body } = archers();
        expect(group.members).toHaveLength(3);
        expect(group.hp).toBeCloseTo(3 * body);
        expect(groupMaxHp(group)).toBeCloseTo(3 * body);
    });

    it('kills one body each time a body worth of health is lost, and rescales the bar to the rest', () => {
        const { squad, group, body } = archers();
        const [first, second, third] = group.members;

        damageUnit(second!, body * 0.9);
        expect(countLiving(group)).toBe(3);

        damageUnit(second!, body * 0.1);
        expect(second!.alive).toBe(false);
        expect(countLiving(group)).toBe(2);
        expect(group.hp / groupMaxHp(group)).toBeCloseTo(1);

        squad.removeDead();
        expect(group.members).toEqual([first, third]);

        damageUnit(first!, body);
        expect(first!.alive).toBe(false);
        expect(third!.alive).toBe(true);
        expect(group.hp / groupMaxHp(group)).toBeCloseTo(1);
    });

    it('kills extra bodies when one hit takes more than a body worth', () => {
        const { group, body } = archers();
        damageUnit(group.members[0]!, body * 2.5);
        expect(countLiving(group)).toBe(1);
        expect(group.hp / groupMaxHp(group)).toBeCloseTo(0.5);
    });

    it('never heals past the living bodies or brings the dead back', () => {
        const { group, body } = archers();
        damageUnit(group.members[0]!, body);
        healUnit(group.members[1]!, body * 5);
        expect(countLiving(group)).toBe(2);
        expect(group.hp).toBeCloseTo(2 * body);
    });

    it('adds a full body of health for each reinforcement', () => {
        const { squad, group, body } = archers();
        damageUnit(group.members[0]!, body * 0.5);
        group.ownedUnit.bodies += 3;
        squad.syncWithProgression();
        expect(countLiving(group)).toBe(6);
        expect(group.hp).toBeCloseTo(5.5 * body);
    });
});
