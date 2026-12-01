import {
    GATE_FIRST_AT,
    GATE_INTERVAL,
    GATE_SPEED,
    gateBodies,
    MAX_SQUAD_BODIES,
    MULTIPLY_FACTOR,
    MULTIPLY_MIN_BODIES,
} from '@/rulebook/gates';
import { SPAWN_Z, SQUAD_Z } from '@/rulebook/rules';
import { SQUAD_UNIT_IDS, SQUAD_UNITS } from '@/rulebook/squad';
import type { Emit, Gate, GateOffer, GateSide } from '@/sim/entities';
import type { Progression } from '@/sim/progression';
import type { Rng } from '@/sim/rng';
import { removeAt } from '@/util/remove_at';

function offerWeight(offer: GateOffer) {
    return SQUAD_UNITS[offer.unit].gate.weight;
}

export function createGates(rng: Rng, progression: Progression, emit: Emit) {
    const gates: Gate[] = [];
    let time = 0;
    let nextGateAt = GATE_FIRST_AT;

    function candidates() {
        const list: GateOffer[] = [];
        for (const unit of SQUAD_UNIT_IDS) {
            const owned = progression.ownedUnit(unit);
            const { perPick, gate } = SQUAD_UNITS[unit];
            const amount = gateBodies(perPick, gate, time);
            if (!owned) {
                if (progression.hasFreeSlot) {
                    list.push({ kind: 'recruit', unit, amount });
                }
                continue;
            }

            list.push({ kind: 'add', unit, amount });
            if (gate.multiplies && owned.bodies >= MULTIPLY_MIN_BODIES) {
                list.push({ kind: 'multiply', unit, factor: MULTIPLY_FACTOR });
            }
        }

        return list;
    }

    function spawn() {
        if (progression.bodies >= MAX_SQUAD_BODIES) {
            return;
        }

        const pool = candidates();
        if (pool.length < 2) {
            return;
        }

        const left = rng.weighted(pool, offerWeight);
        pool.splice(pool.indexOf(left), 1);
        const right = rng.weighted(pool, offerWeight);
        gates.push({ sides: [left, right], z: SPAWN_Z, previousZ: SPAWN_Z });
    }

    function wanted(offer: GateOffer) {
        const owned = progression.ownedUnit(offer.unit);
        switch (offer.kind) {
            case 'multiply':
                return (owned?.bodies ?? 0) * (offer.factor - 1);
            case 'recruit':
            case 'add':
                return owned || progression.hasFreeSlot ? offer.amount : 0;
        }
    }

    function pass(gate: Gate, side: GateSide) {
        const offer = gate.sides[side];
        const room = Math.max(0, MAX_SQUAD_BODIES - progression.bodies);
        const added = Math.min(room, wanted(offer));
        if (added > 0) {
            progression.enlist(offer.unit, added);
        }
        emit({ kind: 'gated', gate, side, added });
    }

    function tick(deltaTime: number, side: GateSide) {
        time += deltaTime;
        if (time >= nextGateAt) {
            nextGateAt += GATE_INTERVAL;
            spawn();
        }

        let passed = false;
        for (let index = gates.length - 1; index >= 0; index--) {
            const gate = gates[index]!;
            gate.previousZ = gate.z;
            gate.z -= GATE_SPEED * deltaTime;
            if (gate.z <= SQUAD_Z) {
                removeAt(gates, index);
                pass(gate, side);
                passed = true;
            }
        }

        return passed;
    }

    return { gates, tick };
}
