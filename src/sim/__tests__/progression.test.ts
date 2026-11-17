import { describe, expect, it } from 'vitest';
import { ATTACK_SPEED_LIMIT, attackRate } from '@/rulebook/combat';
import { UNIQUE_MAX_LEVEL, UNIT_MAX_LEVEL, xpToNext } from '@/rulebook/upgrades';
import { createProgression, type Card } from '@/sim/progression';
import { createRng } from '@/sim/rng';

function subject(card: Card) {
    if (card.kind === 'heal') {
        return undefined;
    }
    return card.kind === 'global' ? card.global : card.unit;
}

describe('createProgression', () => {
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

    it('applies training to the unit stats and caps the unit level', () => {
        const progression = createProgression(createRng(2), 'archers');
        const owned = progression.units[0]!;
        const base = progression.unitStats(owned);
        progression.grantPicks(200);
        while (progression.choice) {
            const train = progression.choice.findIndex(
                (card) =>
                    (card.kind === 'train' || card.kind === 'reinforce' || card.kind === 'unique') &&
                    card.unit === 'archers',
            );
            progression.choose(Math.max(0, train));
        }

        const trained = progression.unitStats(owned);
        expect(owned.level).toBe(UNIT_MAX_LEVEL);
        expect(trained.damage * owned.bodies).toBeGreaterThan(base.damage * 3);
    });

    it('gives less for each extra point of attack speed', () => {
        expect(attackRate(0)).toBe(1);
        expect(attackRate(0.15)).toBeGreaterThan(1.13);
        expect(attackRate(1) - attackRate(0.5)).toBeLessThan(attackRate(0.5) - attackRate(0));
        expect(attackRate(100)).toBeLessThan(1 + ATTACK_SPEED_LIMIT);
    });

    it('offers a unit its unique upgrade and applies it to the stats', () => {
        const progression = createProgression(createRng(2), 'archers');
        const owned = progression.units[0]!;
        const base = progression.unitStats(owned);
        progression.grantPicks(400);
        while (progression.choice) {
            const mine = progression.choice.findIndex((card) => 'unit' in card && card.unit === 'archers');
            progression.choose(Math.max(0, mine));
        }

        expect(owned.uniqueLevel).toBe(UNIQUE_MAX_LEVEL);
        expect(progression.unitStats(owned).critChance).toBeGreaterThan(base.critChance + 0.3);
    });
});
