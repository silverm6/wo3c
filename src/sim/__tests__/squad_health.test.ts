import { describe, expect, it } from 'vitest';
import { groupMaxHp, livingIn, mend, wound } from '@/sim/entities';
import { createProgression } from '@/sim/progression';
import { createRng } from '@/sim/rng';
import { createSquad } from '@/sim/squad';

function archers() {
    const squad = createSquad(createProgression(createRng(1), 'archers'), () => {});
    const group = squad.groups[0]!;

    return { squad, group, body: group.bodyHp };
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

        wound(second!, body * 0.9);
        expect(livingIn(group)).toBe(3);

        wound(second!, body * 0.1);
        expect(second!.alive).toBe(false);
        expect(livingIn(group)).toBe(2);
        expect(group.hp / groupMaxHp(group)).toBeCloseTo(1);

        squad.resolveDeaths();
        expect(group.members).toEqual([first, third]);

        wound(first!, body);
        expect(first!.alive).toBe(false);
        expect(third!.alive).toBe(true);
        expect(group.hp / groupMaxHp(group)).toBeCloseTo(1);
    });

    it('kills extra bodies when one hit takes more than a body worth', () => {
        const { group, body } = archers();
        wound(group.members[0]!, body * 2.5);
        expect(livingIn(group)).toBe(1);
        expect(group.hp / groupMaxHp(group)).toBeCloseTo(0.5);
    });

    it('never heals past the living bodies or brings the dead back', () => {
        const { group, body } = archers();
        wound(group.members[0]!, body);
        mend(group.members[1]!, body * 5);
        expect(livingIn(group)).toBe(2);
        expect(group.hp).toBeCloseTo(2 * body);
    });

    it('adds a full body of health for each reinforcement', () => {
        const { squad, group, body } = archers();
        wound(group.members[0]!, body * 0.5);
        group.owned.bodies += 3;
        squad.sync();
        expect(livingIn(group)).toBe(6);
        expect(group.hp).toBeCloseTo(5.5 * body);
    });
});
