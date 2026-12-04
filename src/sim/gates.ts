import {
    GATE_FIRST_AT,
    GATE_INTERVAL,
    GATE_SPEED,
    gateBodyCount,
    MAX_SQUAD_BODIES,
    GATE_MULTIPLY_FACTOR,
    GATE_MULTIPLY_MIN_BODIES,
} from '../rulebook/gates';
import { SPAWN_Z, SQUAD_Z } from '../rulebook/rules';
import { SQUAD_UNIT_IDS, SQUAD_UNITS } from '../rulebook/squad';
import type { Emit, Gate, GateOffer, GateSide } from './entities';
import type { Progression } from './progression';
import type { Rng } from './rng';
import { swapRemove } from '../util/swap_remove';

function gateOfferWeight(offer: GateOffer) {
    return SQUAD_UNITS[offer.unit].gate.offerWeight;
}

export function createGates(rng: Rng, progression: Progression, emit: Emit) {
    const gates: Gate[] = [];
    let time = 0;
    let nextGateAt = GATE_FIRST_AT;

    function possibleOffers() {
        const list: GateOffer[] = [];
        for (const unit of SQUAD_UNIT_IDS) {
            const owned = progression.ownedUnit(unit);
            const { bodiesPerPick, gate } = SQUAD_UNITS[unit];
            const amount = gateBodyCount(bodiesPerPick, gate, time, progression.globalBonus('gates'));
            if (!owned) {
                if (progression.hasFreeUnitSlot) {
                    list.push({ kind: 'recruit', unit, amount });
                }
                continue;
            }

            list.push({ kind: 'add', unit, amount });
            if (gate.canMultiply && owned.bodies >= GATE_MULTIPLY_MIN_BODIES) {
                list.push({ kind: 'multiply', unit, factor: GATE_MULTIPLY_FACTOR });
            }
        }

        return list;
    }

    function spawnGate() {
        if (progression.totalBodies >= MAX_SQUAD_BODIES) {
            return;
        }

        const pool = possibleOffers();
        if (pool.length < 2) {
            return;
        }

        const left = rng.pickWeighted(pool, gateOfferWeight);
        pool.splice(pool.indexOf(left), 1);
        const right = rng.pickWeighted(pool, gateOfferWeight);
        gates.push({ sides: [left, right], z: SPAWN_Z, previousZ: SPAWN_Z });
    }

    function bodiesOffered(offer: GateOffer) {
        const owned = progression.ownedUnit(offer.unit);
        switch (offer.kind) {
            case 'multiply':
                return (owned?.bodies ?? 0) * (offer.factor - 1);
            case 'recruit':
            case 'add':
                return owned || progression.hasFreeUnitSlot ? offer.amount : 0;
        }
    }

    function passGate(gate: Gate, side: GateSide) {
        const offer = gate.sides[side];
        const freeBodyRoom = Math.max(0, MAX_SQUAD_BODIES - progression.totalBodies);
        const bodiesAdded = Math.min(freeBodyRoom, bodiesOffered(offer));
        if (bodiesAdded > 0) {
            progression.enlist(offer.unit, bodiesAdded);
        }
        emit({ kind: 'passedGate', gate, side, bodiesAdded });
    }

    function tick(deltaTime: number, side: GateSide) {
        time += deltaTime;
        if (time >= nextGateAt) {
            nextGateAt += GATE_INTERVAL;
            spawnGate();
        }

        let passed = false;
        for (let index = gates.length - 1; index >= 0; index--) {
            const gate = gates[index]!;
            gate.previousZ = gate.z;
            gate.z -= GATE_SPEED * deltaTime;
            if (gate.z <= SQUAD_Z) {
                swapRemove(gates, index);
                passGate(gate, side);
                passed = true;
            }
        }

        return passed;
    }

    return { gates, tick };
}
