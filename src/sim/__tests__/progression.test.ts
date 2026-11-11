import { describe, expect, it } from 'vitest';
import { UNIT_MAX_LEVEL, xpToNext } from '@/rulebook/upgrades';
import { createProgression, type Card } from '@/sim/progression';
import { createRng } from '@/sim/rng';

function subject(card: Card) {
    if (card.kind === 'heal') {
        return undefined;
    }
    return card.kind === 'global' ? card.global : card.unit;
}

describe('createProgression', () => {
    it('opens with a recruit choice when there is no starting unit', () => {
        const progression = createProgression(createRng(1));
        expect(progression.choice!.every((card) => card.kind === 'recruit')).toBe(true);

        const card = progression.choose(0)!;
        expect(progression.units.map((owned) => owned.id)).toEqual([subject(card)]);
        expect(progression.choice).toBeUndefined();
    });

    it('offers one choice per level gained', () => {
        const progression = createProgression(createRng(1), 'footmen');
        progression.addXp(xpToNext(1) + xpToNext(2));
        expect(progression.level).toBe(3);

        expect(progression.choose(0)).toBeDefined();
        expect(progression.choose(0)).toBeDefined();
        expect(progression.choice).toBeUndefined();
    });

    it('never offers the same subject twice in one choice', () => {
        const progression = createProgression(createRng(3), 'footmen');
        for (let n = 0; n < 40; n++) {
            progression.grantPicks(1);
            const subjects = progression.choice!.map(subject);
            expect(new Set(subjects).size).toBe(subjects.length);
            progression.choose(0);
        }
    });

    it('stops offering a banished subject', () => {
        const progression = createProgression(createRng(5), 'footmen');
        progression.grantPicks(40);
        const banished = subject(progression.choice![0]!);
        expect(progression.banish(0)).toBe(true);

        while (progression.choice) {
            expect(progression.choice.map(subject)).not.toContain(banished);
            progression.choose(0);
        }
    });

    it('spends reroll charges and refuses once they run out', () => {
        const progression = createProgression(createRng(1), 'footmen');
        progression.grantPicks(1);
        expect(progression.reroll()).toBe(true);
        expect(progression.reroll()).toBe(true);
        expect(progression.reroll()).toBe(false);
    });

    it('applies training to the unit stats and caps the unit level', () => {
        const progression = createProgression(createRng(2), 'archers');
        const owned = progression.units[0]!;
        const base = progression.unitStats(owned);
        progression.grantPicks(200);
        while (progression.choice) {
            const train = progression.choice.findIndex((card) => card.kind === 'train' && card.unit === 'archers');
            progression.choose(Math.max(0, train));
        }

        const trained = progression.unitStats(owned);
        expect(owned.level).toBe(UNIT_MAX_LEVEL);
        expect(trained.damage * owned.bodies).toBeGreaterThan(base.damage * 3);
    });
});
