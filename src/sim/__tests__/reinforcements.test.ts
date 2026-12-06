import { describe, expect, it } from 'vitest';
import {
    REINFORCEMENT_FIRST_AT,
    REINFORCEMENT_INTERVAL,
    REINFORCEMENT_SPEED,
    reinforcementSize,
} from '../../rulebook/reinforcements';
import { SQUAD_UNITS } from '../../rulebook/squad';
import { SPAWN_Z, SQUAD_Z } from '../../rulebook/rules';
import type { ReinforcementOffer, ReinforcementSide, SimEvent } from '../entities';
import { createReinforcements } from '../reinforcements';
import { createProgression } from '../progression';
import { createRng } from '../rng';

const DT = 1 / 30;
const TRAVEL = (SPAWN_Z - SQUAD_Z) / REINFORCEMENT_SPEED;

describe('createReinforcements', () => {
    it('lets each reinforcement pass before the next spawns, so only one is ever on screen', () => {
        expect(TRAVEL).toBeLessThan(REINFORCEMENT_INTERVAL);
    });

    it('spawns a pair of different offers at the top and scrolls it down', () => {
        const { reinforcements, run } = setup();

        run(REINFORCEMENT_FIRST_AT + DT, 0);

        expect(reinforcements.reinforcements).toHaveLength(1);

        const [reinforcement] = reinforcements.reinforcements;
        const [left, right] = reinforcement!.sides;

        expect(left).not.toEqual(right);
        expect(reinforcement!.z).toBeLessThan(SPAWN_Z);
    });

    it('gives the squad the offer on the side it stands on', () => {
        for (const side of [0, 1] as const) {
            const { progression, reinforcements, events, run } = setup(side + 4);
            run(REINFORCEMENT_FIRST_AT + DT, side);
            const offer = reinforcements.reinforcements[0]!.sides[side];
            const before = progression.ownedUnit(offer.unit)?.troops ?? 0;
            const total = progression.totalTroops;

            run(TRAVEL, side);

            const passed = events.find((event) => event.kind === 'passedReinforcement');

            expect(passed).toMatchObject({ side, troopsAdded: troopsFrom(offer, before) });
            expect(progression.ownedUnit(offer.unit)!.troops).toBe(before + troopsFrom(offer, before));
            expect(progression.totalTroops).toBe(total + troopsFrom(offer, before));
            expect(reinforcements.reinforcements).toHaveLength(0);
        }
    });

    it('offers Rock Giants one at a time and never doubles them', () => {
        const events: SimEvent[] = [];
        for (const seed of [1, 2, 3, 4, 5]) {
            const rng = createRng(seed);
            const progression = createProgression(rng, { giants: 1 });
            const reinforcements = createReinforcements(rng, progression, progression.enlist, (event) =>
                events.push(event),
            );
            for (let n = 0; n < (60 * 20) / DT; n++) {
                reinforcements.tick(DT, n % 2 === 0 ? 0 : 1);
            }
        }

        const offers = events.flatMap((event) =>
            event.kind === 'passedReinforcement' ? event.reinforcement.sides : [],
        );
        const giants = offers.filter((offer) => offer.unit === 'giants');

        expect(giants.length).toBeGreaterThan(0);

        const giantsComeAlone = giants.every((offer) => offer.kind !== 'multiply' && offer.amount === 1);
        const someComeInGroups = offers.some((offer) => offer.kind !== 'multiply' && offer.amount > 1);

        expect(giantsComeAlone).toBe(true);
        expect(someComeInGroups).toBe(true);
    });

    it('keeps growing the squad with no troop limit', () => {
        const { progression, run } = setup();

        run(60 * 20, 1);

        expect(progression.totalTroops).toBeGreaterThan(40);
    });

    it('never offers ×2 for a unit type with no troops left', () => {
        const offers: ReinforcementOffer[] = [];
        for (const seed of [1, 2, 3, 4, 5]) {
            const { progression, reinforcements } = setup(seed);
            progression.enlist('footmen', 2);
            const footmen = progression.ownedUnit('footmen')!;
            for (let n = 0; n < (60 * 5) / DT; n++) {
                footmen.troops = 0;
                reinforcements.tick(DT, 0);
                const spawned = reinforcements.reinforcements[0]?.sides ?? [];
                offers.push(...spawned);
            }
        }

        const footmenDoubled = offers.some((offer) => offer.unit === 'footmen' && offer.kind === 'multiply');
        const footmenAdded = offers.some((offer) => offer.unit === 'footmen' && offer.kind === 'add');

        expect(footmenAdded).toBe(true);
        expect(footmenDoubled).toBe(false);
    });

    it('offers ×2 less often than adding troops', () => {
        const offers: ReinforcementOffer[] = [];
        for (const seed of [1, 2, 3, 4, 5]) {
            const { events, run } = setup(seed);
            run(60 * 10, 0);
            for (const event of events) {
                if (event.kind === 'passedReinforcement') {
                    offers.push(...event.reinforcement.sides);
                }
            }
        }

        const multiplies = offers.filter((offer) => offer.kind === 'multiply').length;
        const adds = offers.filter((offer) => offer.kind === 'add').length;

        expect(multiplies).toBeGreaterThan(0);
        expect(multiplies * 2).toBeLessThan(adds);
    });
});

describe('level-up cards', () => {
    it('keep training a recruited unit type after all its troops died', () => {
        const rng = createRng(2);
        const progression = createProgression(rng, { footmen: 2 });
        progression.ownedUnit('footmen')!.troops = 0;
        progression.enlist('archers', 3);
        const trained: string[] = [];

        for (let n = 0; n < 40; n++) {
            progression.grantPicks(1);
            for (const card of progression.offeredCards!) {
                if (card.kind === 'train') {
                    trained.push(card.unit);
                }
            }
            progression.chooseCard(0);
        }

        expect(trained).toContain('footmen');
    });

    it('never add units, which only come from reinforcements', () => {
        const rng = createRng(9);
        const progression = createProgression(rng, { footmen: 2 });
        for (let n = 0; n < 60; n++) {
            progression.grantPicks(1);
            const noRecruitCards = progression.offeredCards!.every((card) => card.kind !== ('recruit' as string));

            expect(noRecruitCards).toBe(true);

            progression.chooseCard(0);
        }

        expect(progression.units).toHaveLength(1);
        expect(progression.totalTroops).toBe(2);
    });
});

describe('reinforcementSize', () => {
    it('adds the reinforcement bonus on top of the time growth, within the unit cap', () => {
        const footmen = SQUAD_UNITS.footmen;
        const giants = SQUAD_UNITS.giants;
        const footmenAtStart = reinforcementSize(footmen.troopsPerPick, footmen.reinforcement, 0, 0);
        const footmenWithBonus = reinforcementSize(footmen.troopsPerPick, footmen.reinforcement, 0, 0.5);
        const giantsLate = reinforcementSize(giants.troopsPerPick, giants.reinforcement, 600, 1);

        expect(footmenAtStart).toBe(2);
        expect(footmenWithBonus).toBe(3);
        expect(giantsLate).toBe(1);
    });
});

function setup(seed = 1) {
    const rng = createRng(seed);
    const progression = createProgression(rng, { archers: 3 });
    const events: SimEvent[] = [];
    const reinforcements = createReinforcements(rng, progression, progression.enlist, (event) => events.push(event));

    function run(seconds: number, side: ReinforcementSide) {
        for (let n = 0; n < seconds / DT; n++) {
            reinforcements.tick(DT, side);
        }
    }

    return { progression, reinforcements, events, run };
}

function troopsFrom(offer: ReinforcementOffer, before: number) {
    return offer.kind === 'multiply' ? before * (offer.factor - 1) : offer.amount;
}
