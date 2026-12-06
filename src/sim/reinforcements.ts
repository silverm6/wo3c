import {
    REINFORCEMENT_FIRST_AT,
    REINFORCEMENT_INTERVAL,
    REINFORCEMENT_SPEED,
    reinforcementSize,
    MAX_SQUAD_TROOPS,
    REINFORCEMENT_MULTIPLY_FACTOR,
    REINFORCEMENT_MULTIPLY_MIN_TROOPS,
} from '../rulebook/reinforcements';
import { SPAWN_Z, SQUAD_Z } from '../rulebook/rules';
import { SQUAD_UNIT_IDS, SQUAD_UNITS } from '../rulebook/squad';
import { removeItem } from '../util/remove_item';
import type { Emit, Reinforcement, ReinforcementOffer, ReinforcementSide } from './entities';
import type { Progression } from './progression';
import type { Rng } from './rng';
import { swapRemove } from '../util/swap_remove';

export function createReinforcements(rng: Rng, progression: Progression, emit: Emit) {
    const reinforcements: Reinforcement[] = [];
    let time = 0;
    let nextReinforcementAt = REINFORCEMENT_FIRST_AT;

    // Every squad unit can be offered: recruit if the squad doesn't have it yet, otherwise add. Units that can multiply
    // and have at least 3 troops can also be offered as multiply (×2).
    function possibleOffers() {
        const list: ReinforcementOffer[] = [];
        for (const unit of SQUAD_UNIT_IDS) {
            const owned = progression.ownedUnit(unit);
            const { troopsPerPick, reinforcement } = SQUAD_UNITS[unit];
            const bonus = progression.globalBonus('reinforcements');
            const amount = reinforcementSize(troopsPerPick, reinforcement, time, bonus);
            if (!owned) {
                list.push({ kind: 'recruit', unit, amount });
                continue;
            }

            list.push({ kind: 'add', unit, amount });
            if (reinforcement.canMultiply && owned.troops >= REINFORCEMENT_MULTIPLY_MIN_TROOPS) {
                list.push({ kind: 'multiply', unit, factor: REINFORCEMENT_MULTIPLY_FACTOR });
            }
        }

        return list;
    }

    // Skipped when the squad is full or there are fewer than 2 possible offers. Otherwise two different offers are
    // picked, one for each side, with some units coming up more often than others. Both sides can be the same unit,
    // e.g. add and multiply.
    function spawnReinforcement() {
        if (progression.totalTroops >= MAX_SQUAD_TROOPS) {
            return;
        }

        const pool = possibleOffers();
        if (pool.length < 2) {
            return;
        }

        const left = rng.pickWeighted(pool, reinforcementOfferWeight);
        removeItem(pool, left);
        const right = rng.pickWeighted(pool, reinforcementOfferWeight);
        reinforcements.push({ sides: [left, right], z: SPAWN_Z, previousZ: SPAWN_Z });
    }

    function troopsOffered(offer: ReinforcementOffer) {
        switch (offer.kind) {
            case 'multiply': {
                const troops = progression.ownedUnit(offer.unit)?.troops ?? 0;
                return troops * (offer.factor - 1);
            }
            case 'recruit':
            case 'add':
                return offer.amount;
        }
    }

    // The offer on the squad's side is applied, cut down to fit the squad's troop cap. Multiply ×2 adds as many troops
    // as the unit already has.
    function passReinforcement(reinforcement: Reinforcement, side: ReinforcementSide) {
        const offer = reinforcement.sides[side];
        const freeTroopRoom = Math.max(0, MAX_SQUAD_TROOPS - progression.totalTroops);
        const offered = troopsOffered(offer);
        const troopsAdded = Math.min(freeTroopRoom, offered);

        if (troopsAdded > 0) {
            progression.enlist(offer.unit, troopsAdded);
        }

        emit({ kind: 'passedReinforcement', reinforcement, side, troopsAdded });
    }

    // Reinforcements come at regular intervals, starting a few seconds in. Each moves toward the squad and is applied
    // when it reaches it.
    function tick(secondsSinceLastUpdate: number, side: ReinforcementSide) {
        time += secondsSinceLastUpdate;
        if (time >= nextReinforcementAt) {
            nextReinforcementAt += REINFORCEMENT_INTERVAL;
            spawnReinforcement();
        }

        let passed = false;
        for (let index = reinforcements.length - 1; index >= 0; index--) {
            const reinforcement = reinforcements[index]!;
            reinforcement.z -= REINFORCEMENT_SPEED * secondsSinceLastUpdate;
            if (reinforcement.z <= SQUAD_Z) {
                swapRemove(reinforcements, index);
                passReinforcement(reinforcement, side);
                passed = true;
            }
        }

        return passed;
    }

    return { reinforcements, tick };
}

function reinforcementOfferWeight(offer: ReinforcementOffer) {
    return SQUAD_UNITS[offer.unit].reinforcement.offerWeight;
}
