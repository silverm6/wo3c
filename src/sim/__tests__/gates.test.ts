import { describe, expect, it } from 'vitest';
import { GATE_FIRST_AT, GATE_INTERVAL, GATE_SPEED, MAX_SQUAD_BODIES, gateBodyCount } from '../../rulebook/gates';
import { SQUAD_UNITS } from '../../rulebook/squad';
import { SPAWN_Z, SQUAD_Z } from '../../rulebook/rules';
import type { GateOffer, GateSide, SimEvent } from '../entities';
import { createGates } from '../gates';
import { createProgression } from '../progression';
import { createRng } from '../rng';

const DT = 1 / 30;
const TRAVEL = (SPAWN_Z - SQUAD_Z) / GATE_SPEED;

function setup(seed = 1) {
    const rng = createRng(seed);
    const progression = createProgression(rng, { archers: 3 });
    const events: SimEvent[] = [];
    const gates = createGates(rng, progression, (event) => events.push(event));

    function run(seconds: number, side: GateSide) {
        for (let n = 0; n < seconds / DT; n++) {
            gates.tick(DT, side);
        }
    }

    return { progression, gates, events, run };
}

function bodiesFrom(offer: GateOffer, before: number) {
    return offer.kind === 'multiply' ? before * (offer.factor - 1) : offer.amount;
}

describe('createGates', () => {
    it('lets each gate pass before the next spawns, so only one is ever on screen', () => {
        expect(TRAVEL).toBeLessThan(GATE_INTERVAL);
    });

    it('spawns a pair of different offers at the top and scrolls it down', () => {
        const { gates, run } = setup();
        run(GATE_FIRST_AT + DT, 0);
        expect(gates.gates).toHaveLength(1);

        const [gate] = gates.gates;
        const [left, right] = gate!.sides;
        expect(left).not.toEqual(right);
        expect(gate!.z).toBeLessThan(SPAWN_Z);
    });

    it('gives the squad the offer on the side it stands on', () => {
        for (const side of [0, 1] as const) {
            const { progression, gates, events, run } = setup(side + 4);
            run(GATE_FIRST_AT + DT, side);
            const offer = gates.gates[0]!.sides[side];
            const before = progression.ownedUnit(offer.unit)?.bodies ?? 0;
            const total = progression.totalBodies;
            run(TRAVEL, side);

            const passed = events.find((event) => event.kind === 'passedGate');
            expect(passed).toMatchObject({ side, bodiesAdded: bodiesFrom(offer, before) });
            expect(progression.ownedUnit(offer.unit)!.bodies).toBe(before + bodiesFrom(offer, before));
            expect(progression.totalBodies).toBe(total + bodiesFrom(offer, before));
            expect(gates.gates).toHaveLength(0);
        }
    });

    it('offers Rock Giants one at a time and never doubles them', () => {
        const events: SimEvent[] = [];
        for (const seed of [1, 2, 3, 4, 5]) {
            const rng = createRng(seed);
            const progression = createProgression(rng, { giants: 1 });
            const gates = createGates(rng, progression, (event) => events.push(event));
            for (let n = 0; n < (60 * 20) / DT; n++) {
                gates.tick(DT, n % 2 === 0 ? 0 : 1);
            }
        }

        const offers = events.flatMap((event) => (event.kind === 'passedGate' ? event.gate.sides : []));
        const giants = offers.filter((offer) => offer.unit === 'giants');
        expect(giants.length).toBeGreaterThan(0);
        expect(giants.every((offer) => offer.kind !== 'multiply' && offer.amount === 1)).toBe(true);
        expect(offers.some((offer) => offer.kind !== 'multiply' && offer.amount > 1)).toBe(true);
    });

    it('never grows the squad past its body limit', () => {
        const { progression, run } = setup();
        run(60 * 20, 1);
        expect(progression.totalBodies).toBeLessThanOrEqual(MAX_SQUAD_BODIES);
        expect(progression.totalBodies).toBeGreaterThan(MAX_SQUAD_BODIES / 2);
    });
});

describe('level-up cards', () => {
    it('keep training a recruited unit type after all its bodies died', () => {
        const rng = createRng(2);
        const progression = createProgression(rng, { footmen: 2 });
        progression.ownedUnit('footmen')!.bodies = 0;
        progression.enlist('archers', 3);
        const trained = new Set<string>();
        for (let n = 0; n < 40; n++) {
            progression.grantPicks(1);
            for (const card of progression.offeredCards!) {
                if (card.kind === 'train') {
                    trained.add(card.unit);
                }
            }
            progression.chooseCard(0);
        }
        expect(trained).toContain('footmen');
    });

    it('never add units, which only come from gates', () => {
        const rng = createRng(9);
        const progression = createProgression(rng, { footmen: 2 });
        for (let n = 0; n < 60; n++) {
            progression.grantPicks(1);
            expect(progression.offeredCards!.every((card) => card.kind !== ('recruit' as string))).toBe(true);
            progression.chooseCard(0);
        }
        expect(progression.units).toHaveLength(1);
        expect(progression.totalBodies).toBe(2);
    });
});

describe('gateBodyCount', () => {
    it('adds the gate bonus on top of the time growth, within the unit cap', () => {
        const footmen = SQUAD_UNITS.footmen;
        const giants = SQUAD_UNITS.giants;
        expect(gateBodyCount(footmen.bodiesPerPick, footmen.gate, 0, 0)).toBe(2);
        expect(gateBodyCount(footmen.bodiesPerPick, footmen.gate, 0, 0.5)).toBe(3);
        expect(gateBodyCount(giants.bodiesPerPick, giants.gate, 600, 1)).toBe(1);
    });
});
