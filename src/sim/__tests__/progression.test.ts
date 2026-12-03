import { describe, expect, it } from 'vitest';
import { MAX_ATTACK_SPEED_BONUS, attackRateMultiplier } from '../../rulebook/combat';
import { UNIQUE_MAX_LEVEL, UNIT_MAX_LEVEL, xpToLevelUp } from '../../rulebook/upgrades';
import { createProgression, type Card } from '../progression';
import { createRng } from '../rng';

function subject(card: Card) {
    if (card.kind === 'heal') {
        return undefined;
    }
    return card.kind === 'globalUpgrade' ? card.upgrade : card.unit;
}

describe('createProgression', () => {
    it('offers one choice per level gained', () => {
        const rng = createRng(1);
        const progression = createProgression(rng, { footmen: 2 });
        progression.addXp(xpToLevelUp(1) + xpToLevelUp(2));
        expect(progression.level).toBe(3);

        expect(progression.chooseCard(0)).toBeDefined();
        expect(progression.chooseCard(0)).toBeDefined();
        expect(progression.offeredCards).toBeUndefined();
    });

    it('never offers the same subject twice in one choice', () => {
        const rng = createRng(3);
        const progression = createProgression(rng, { footmen: 2 });
        for (let n = 0; n < 40; n++) {
            progression.grantPicks(1);
            const subjects = progression.offeredCards!.map(subject);
            const unique = new Set(subjects);
            expect(unique.size).toBe(subjects.length);
            progression.chooseCard(0);
        }
    });

    it('applies training to the unit stats and caps the unit level', () => {
        const rng = createRng(2);
        const progression = createProgression(rng, { archers: 3 });
        const owned = progression.units[0]!;
        const base = progression.unitStats(owned);
        progression.grantPicks(200);
        while (progression.offeredCards) {
            const train = progression.offeredCards.findIndex(
                (card) => (card.kind === 'train' || card.kind === 'unique') && card.unit === 'archers',
            );
            progression.chooseCard(Math.max(0, train));
        }

        const trained = progression.unitStats(owned);
        expect(owned.level).toBe(UNIT_MAX_LEVEL);
        expect(trained.damage * owned.bodies).toBeGreaterThan(base.damage * 3);
    });

    it('gives less for each extra point of attack speed', () => {
        expect(attackRateMultiplier(0)).toBe(1);
        expect(attackRateMultiplier(0.15)).toBeGreaterThan(1.13);
        expect(attackRateMultiplier(1) - attackRateMultiplier(0.5)).toBeLessThan(
            attackRateMultiplier(0.5) - attackRateMultiplier(0),
        );
        expect(attackRateMultiplier(100)).toBeLessThan(1 + MAX_ATTACK_SPEED_BONUS);
    });

    it('offers a unit its unique upgrade and applies it to the stats', () => {
        const rng = createRng(2);
        const progression = createProgression(rng, { archers: 3 });
        const owned = progression.units[0]!;
        const base = progression.unitStats(owned);
        progression.grantPicks(400);
        while (progression.offeredCards) {
            const mine = progression.offeredCards.findIndex((card) => 'unit' in card && card.unit === 'archers');
            progression.chooseCard(Math.max(0, mine));
        }

        expect(owned.uniqueLevel).toBe(UNIQUE_MAX_LEVEL);
        expect(progression.unitStats(owned).critChance).toBeGreaterThan(base.critChance + 0.3);
    });
});
