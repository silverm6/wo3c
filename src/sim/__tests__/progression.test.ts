import { describe, expect, it } from 'vitest';
import { MAX_ATTACK_SPEED_BONUS, attackRateMultiplier } from '../../rulebook/combat';
import { SQUAD_UNITS } from '../../rulebook/squad';
import { GLOBAL_UPGRADES, PERKS, RARITIES, UNIT_MAX_LEVEL, xpToLevelUp } from '../../rulebook/upgrades';
import { createProgression, type Card } from '../progression';
import { createRng } from '../rng';

describe('createProgression', () => {
    it('offers one choice per level gained', () => {
        const rng = createRng(1);
        const progression = createProgression(rng, { footmen: 2 });

        progression.addXp(xpToLevelUp(1) + xpToLevelUp(2));

        expect(progression.level).toBe(3);

        const firstChoice = progression.chooseCard(0);

        expect(firstChoice).toBeDefined();

        const secondChoice = progression.chooseCard(0);

        expect(secondChoice).toBeDefined();
        expect(progression.offeredCards).toBeUndefined();
    });

    it('banks xp below the level threshold without offering a choice', () => {
        const rng = createRng(1);
        const progression = createProgression(rng, { footmen: 2 });
        const almostLevel = xpToLevelUp(1) - 1;

        progression.addXp(almostLevel);

        expect(progression.level).toBe(1);
        expect(progression.xp).toBe(almostLevel);
        expect(progression.offeredCards).toBeUndefined();

        progression.addXp(1);

        expect(progression.level).toBe(2);
        expect(progression.xp).toBe(0);
        expect(progression.offeredCards).toBeDefined();
    });

    it('carries leftover xp into the next level', () => {
        const rng = createRng(1);
        const progression = createProgression(rng, { footmen: 2 });

        progression.addXp(xpToLevelUp(1) + 3);

        expect(progression.level).toBe(2);
        expect(progression.xp).toBe(3);
        expect(progression.xpToNextLevel).toBe(xpToLevelUp(2));
    });

    it('scales xp gain by the Tome of Experience bonus', () => {
        const rng = createRng(1);
        const progression = createProgression(rng, { footmen: 2 });
        progression.globalUpgrades.push({ id: 'tome', definition: GLOBAL_UPGRADES.tome, level: 1, bonus: 0.5 });

        progression.addXp(2);

        expect(progression.xp).toBeCloseTo(3);
    });

    it('reports the current total bonus a card would add to', () => {
        const rng = createRng(1);
        const progression = createProgression(rng, { archers: 2 });
        const rarity = RARITIES[0];
        const drums: Card = { kind: 'globalUpgrade', upgrade: 'drums', amount: 0.05, rarity };
        const archerDamage: Card = { kind: 'train', unit: 'archers', perk: 'damage', amount: 0.15, rarity };

        expect(progression.currentBonus(drums)).toBe(0);
        expect(progression.currentBonus(archerDamage)).toBe(0);

        progression.globalUpgrades.push({ id: 'drums', definition: GLOBAL_UPGRADES.drums, level: 2, bonus: 0.1 });
        progression.units[0]!.perkBonus.damage = 0.3;

        expect(progression.currentBonus(drums)).toBeCloseTo(0.1);
        expect(progression.currentBonus(archerDamage)).toBeCloseTo(0.4);
        expect(progression.currentBonus({ kind: 'heal' })).toBe(0);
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

    it('offers mechanic upgrades less often than plain stat upgrades', () => {
        const offers = { mechanic: 0, plain: 0 };
        for (let seed = 0; seed < 1000; seed++) {
            const rng = createRng(seed);
            const progression = createProgression(rng, { footmen: 2 });
            progression.grantPicks(1);
            for (const card of progression.offeredCards!) {
                if (card.kind === 'globalUpgrade') {
                    offers[GLOBAL_UPGRADES[card.upgrade].mechanic ? 'mechanic' : 'plain']++;
                }
            }
        }

        expect(offers.mechanic / 6 / (offers.plain / 9)).toBeLessThan(0.2);
    });

    it('keeps offering an owned mechanic upgrade less often than an owned plain one', () => {
        const offers = { lightning: 0, drums: 0 };
        for (let seed = 0; seed < 1000; seed++) {
            const rng = createRng(seed);
            const progression = createProgression(rng, { footmen: 2 });
            for (const id of ['lightning', 'drums'] as const) {
                progression.globalUpgrades.push({ id, definition: GLOBAL_UPGRADES[id], level: 1, bonus: 0 });
            }
            progression.grantPicks(1);
            for (const card of progression.offeredCards!) {
                if (card.kind === 'globalUpgrade' && (card.upgrade === 'lightning' || card.upgrade === 'drums')) {
                    offers[card.upgrade]++;
                }
            }
        }

        expect(offers.drums).toBeGreaterThan(0);
        expect(offers.lightning / offers.drums).toBeLessThan(0.2);
    });

    it('applies training to the unit stats and caps the unit level', () => {
        const rng = createRng(2);
        const progression = createProgression(rng, { archers: 3 });
        const owned = progression.units[0]!;
        const base = progression.unitStats(owned);

        progression.grantPicks(200);
        while (progression.offeredCards) {
            const train = progression.offeredCards.findIndex(
                (card) => card.kind === 'train' && card.unit === 'archers',
            );
            progression.chooseCard(Math.max(0, train));
        }

        const trained = progression.unitStats(owned);

        expect(owned.level).toBe(UNIT_MAX_LEVEL);
        expect(trained.damage * owned.troops).toBeGreaterThan(base.damage * 3);
    });

    it('gives less for each extra point of attack speed', () => {
        const withoutBonus = attackRateMultiplier(0);
        const smallBonus = attackRateMultiplier(0.15);
        const halfBonus = attackRateMultiplier(0.5);
        const fullBonus = attackRateMultiplier(1);
        const hugeBonus = attackRateMultiplier(100);

        expect(withoutBonus).toBe(1);
        expect(smallBonus).toBeGreaterThan(1.13);
        expect(fullBonus - halfBonus).toBeLessThan(halfBonus - withoutBonus);
        expect(hugeBonus).toBeLessThan(1 + MAX_ATTACK_SPEED_BONUS);
    });

    it('scales the item cards of a unit type by its perk power', () => {
        const rng = createRng(4);
        const progression = createProgression(rng, { giants: 1 });
        let found: Extract<Card, { kind: 'train' }> | undefined;
        for (let pick = 0; pick < 40 && !found; pick++) {
            progression.grantPicks(1);
            const cards = progression.offeredCards ?? [];
            found = cards.find((card): card is Extract<Card, { kind: 'train' }> => card.kind === 'train');
            progression.chooseCard(0);
        }

        expect(found).toBeDefined();

        const expected = PERKS[found!.perk].amount * found!.rarity.power * SQUAD_UNITS.giants.perkPower;

        expect(SQUAD_UNITS.giants.perkPower).toBeLessThan(1);
        expect(found!.amount).toBeCloseTo(expected);
    });
});

function subject(card: Card) {
    if (card.kind === 'heal') {
        return undefined;
    }

    return card.kind === 'globalUpgrade' ? card.upgrade : card.unit;
}
