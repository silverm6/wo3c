import {
    REINFORCEMENT_FIRST_AT,
    REINFORCEMENT_INTERVAL,
    REINFORCEMENT_SPEED,
    reinforcementSize,
    REINFORCEMENT_MULTIPLY_FACTOR,
    REINFORCEMENT_MULTIPLY_WEIGHT,
} from '../rulebook/reinforcements';
import { SPAWN_Z, SQUAD_Z } from '../rulebook/rules';
import { SQUAD_UNIT_IDS, SQUAD_UNITS, type SquadUnitId } from '../rulebook/squad';
import type { Emit, Reinforcement, ReinforcementOffer, ReinforcementSide } from './entities';
import type { Progression } from './progression';
import type { Rng } from './rng';

type Enlist = (id: SquadUnitId, count: number) => void;

export function createReinforcements(rng: Rng, progression: Progression, enlist: Enlist, emit: Emit) {
    const reinforcements: Reinforcement[] = [];
    let time = 0;
    let nextReinforcementAt = REINFORCEMENT_FIRST_AT;

    // Reinforcements come at regular intervals, starting a few seconds in.
    function tick(secondsSinceLastUpdate: number, side: ReinforcementSide) {
        time += secondsSinceLastUpdate;
        if (time >= nextReinforcementAt) {
            nextReinforcementAt += REINFORCEMENT_INTERVAL;
            spawnReinforcement();
        }

        for (let index = reinforcements.length - 1; index >= 0; index--) {
            const reinforcement = reinforcements[index]!;
            reinforcement.z -= REINFORCEMENT_SPEED * secondsSinceLastUpdate;
            if (reinforcement.z <= SQUAD_Z) {
                reinforcements.splice(index, 1);
                passReinforcement(reinforcement, side);
            }
        }
    }

    // Two different offers are picked, one for each side, with some units coming up more often than others and ×2
    // rarer than the rest. Both sides can be the same unit, e.g. add and multiply.
    function spawnReinforcement() {
        const pool = possibleOffers();
        const left = rng.pickWeighted(pool, reinforcementOfferWeight);
        const leftIndex = pool.indexOf(left);
        pool.splice(leftIndex, 1);

        const right = rng.pickWeighted(pool, reinforcementOfferWeight);
        reinforcements.push({ sides: [left, right], z: SPAWN_Z, previousZ: SPAWN_Z });
    }

    // The recruit sizes grow with run time so reinforcements keep up as the horde gets tougher.
    function possibleOffers() {
        const list: ReinforcementOffer[] = [];
        const bonus = progression.globalBonus('reinforcements');

        for (const unit of SQUAD_UNIT_IDS) {
            const owned = progression.ownedUnit(unit);
            const { troopsPerPick, reinforcement } = SQUAD_UNITS[unit];
            const amount = reinforcementSize(troopsPerPick, reinforcement, time, bonus);
            if (owned === undefined) {
                list.push({ kind: 'recruit', unit, amount });
                continue;
            }

            list.push({ kind: 'add', unit, amount });
            if (reinforcement.canMultiply && owned.troops > 0) {
                list.push({ kind: 'multiply', unit, factor: REINFORCEMENT_MULTIPLY_FACTOR });
            }
        }

        return list;
    }

    function passReinforcement(reinforcement: Reinforcement, side: ReinforcementSide) {
        const offer = reinforcement.sides[side];
        const troopsAdded = troopsOffered(offer);

        if (troopsAdded > 0) {
            enlist(offer.unit, troopsAdded);
        }

        emit({ kind: 'passedReinforcement', reinforcement, side, troopsAdded });
    }

    function troopsOffered(offer: ReinforcementOffer) {
        switch (offer.kind) {
            case 'multiply': {
                const owned = progression.ownedUnit(offer.unit)!;
                return owned.troops * (offer.factor - 1);
            }
            case 'recruit':
            case 'add':
                return offer.amount;
        }
    }

    return { reinforcements, tick };
}

function reinforcementOfferWeight(offer: ReinforcementOffer) {
    const unitWeight = SQUAD_UNITS[offer.unit].reinforcement.offerWeight;

    return offer.kind === 'multiply' ? unitWeight * REINFORCEMENT_MULTIPLY_WEIGHT : unitWeight;
}
