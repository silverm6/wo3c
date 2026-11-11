import type { CombatStats } from '@/rulebook/combat';
import {
    SQUAD_UNIT_IDS,
    SQUAD_UNITS,
    type SquadUnitDefinition,
    type SquadUnitId,
    type UnitPerk,
} from '@/rulebook/squad';
import {
    CHARGES,
    CHOICE_SIZE,
    GLOBAL_IDS,
    GLOBAL_MAX_LEVEL,
    GLOBAL_SLOTS,
    GLOBALS,
    OFFER_WEIGHTS,
    PERKS,
    RARITIES,
    UNIT_MAX_LEVEL,
    UNIT_SLOTS,
    xpToNext,
    type GlobalUpgrade,
    type GlobalId,
    type GlobalStat,
    type Rarity,
    type ScaledPerk,
} from '@/rulebook/upgrades';
import type { Rng } from '@/sim/rng';

export type Card =
    | { kind: 'recruit'; unit: SquadUnitId }
    | {
          kind: 'train';
          unit: SquadUnitId;
          perk: UnitPerk;
          amount: number;
          rarity: Rarity;
      }
    | { kind: 'global'; global: GlobalId; amount: number; rarity: Rarity }
    | { kind: 'heal' };

export interface OwnedUnit {
    id: SquadUnitId;
    definition: SquadUnitDefinition;
    level: number;
    bodies: number;
    bonus: Record<ScaledPerk, number>;
    damageDealt: number;
}

export interface OwnedGlobal {
    id: GlobalId;
    definition: GlobalUpgrade;
    level: number;
    total: number;
}

interface Candidate {
    weight: number;
    make: () => Card;
}

export function createProgression(rng: Rng, startingUnit?: SquadUnitId) {
    const units: OwnedUnit[] = [];
    const globals: OwnedGlobal[] = [];
    const banished = new Set<SquadUnitId | GlobalId>();
    const charges: Record<keyof typeof CHARGES, number> = { ...CHARGES };
    let level = 1;
    let xp = 0;
    let pendingPicks = 0;
    let choice: Card[] | undefined;

    if (startingUnit) {
        apply({ kind: 'recruit', unit: startingUnit });
    } else {
        pendingPicks = 1;
    }

    dealNextChoice();

    function ownedUnit(id: SquadUnitId) {
        return units.find((owned) => owned.id === id);
    }

    function ownedGlobal(id: GlobalId) {
        return globals.find((owned) => owned.id === id);
    }

    function globalTotal(stat: GlobalStat) {
        let total = 0;
        for (const owned of globals) {
            if (owned.definition.stat === stat) {
                total += owned.total;
            }
        }

        return total;
    }

    function unitStats(owned: OwnedUnit): CombatStats {
        const base = owned.definition.stats;
        const bonus = owned.bonus;
        const isRanged = owned.definition.attack === 'ranged';
        return {
            ...base,
            hp: base.hp * (1 + bonus.hp + globalTotal('hp')),
            armor: base.armor + bonus.armor + globalTotal('armor'),
            damage: base.damage * (1 + bonus.damage + globalTotal('damage')),
            cooldown: base.cooldown / (1 + bonus.attackSpeed + globalTotal('attackSpeed')),
            range: isRanged ? base.range * (1 + bonus.range + globalTotal('range')) : base.range,
            splash: base.splash * (1 + bonus.splash + globalTotal('splash')),
            bounces: base.bounces + bonus.bounces,
            critChance: base.critChance + globalTotal('critChance'),
            armorPierce: base.armorPierce + globalTotal('armorPierce'),
        };
    }

    function squadMultipliers() {
        return {
            pickupRadius: 1 + globalTotal('pickup'),
            xpGain: 1 + globalTotal('xp'),
            moveSpeed: 1 + globalTotal('squadSpeed'),
            respawnTime: 1 / (1 + globalTotal('respawn')),
        };
    }

    function rollRarity() {
        return rng.weighted(RARITIES, (rarity) => rarity.weight);
    }

    function trainCard(unit: SquadUnitId): Card {
        const definition = SQUAD_UNITS[unit];
        const perk = rng.pick(definition.perks);
        if (perk === 'reinforce') {
            return { kind: 'train', unit, perk, amount: definition.perPick, rarity: RARITIES[0] };
        }

        const rarity = rollRarity();
        const scaled = PERKS[perk].amount * rarity.power;
        const amount = PERKS[perk].whole ? Math.max(1, Math.floor(scaled)) : scaled;

        return { kind: 'train', unit, perk, amount, rarity };
    }

    function globalCard(global: GlobalId): Card {
        const rarity = rollRarity();

        return { kind: 'global', global, amount: GLOBALS[global].amount * rarity.power, rarity };
    }

    function candidates() {
        const list: Candidate[] = [];
        for (const unit of SQUAD_UNIT_IDS) {
            const owned = ownedUnit(unit);
            if (banished.has(unit)) {
                continue;
            }

            if (!owned) {
                if (units.length < UNIT_SLOTS) {
                    list.push({ weight: OFFER_WEIGHTS.recruit, make: () => ({ kind: 'recruit', unit }) });
                }
            } else if (owned.level < UNIT_MAX_LEVEL) {
                list.push({ weight: OFFER_WEIGHTS.train, make: () => trainCard(unit) });
            }
        }

        if (units.length === 0) {
            return list;
        }

        for (const global of GLOBAL_IDS) {
            const owned = ownedGlobal(global);
            if (banished.has(global)) {
                continue;
            }

            if (!owned) {
                if (globals.length < GLOBAL_SLOTS) {
                    list.push({ weight: OFFER_WEIGHTS.newGlobal, make: () => globalCard(global) });
                }
            } else if (owned.level < GLOBAL_MAX_LEVEL) {
                list.push({ weight: OFFER_WEIGHTS.globalLevel, make: () => globalCard(global) });
            }
        }

        return list;
    }

    function offer(): Card[] {
        const pool = candidates();
        const cards: Card[] = [];
        while (cards.length < CHOICE_SIZE && pool.length > 0) {
            const pick = rng.weighted(pool, (candidate) => candidate.weight);
            pool.splice(pool.indexOf(pick), 1);
            cards.push(pick.make());
        }
        return cards.length > 0 ? cards : [{ kind: 'heal' }];
    }

    function dealNextChoice() {
        if (!choice && pendingPicks > 0) {
            choice = offer();
        }
    }

    function apply(card: Card) {
        switch (card.kind) {
            case 'recruit': {
                const definition = SQUAD_UNITS[card.unit];
                units.push({
                    id: card.unit,
                    definition,
                    level: 1,
                    bodies: definition.perPick,
                    bonus: { damage: 0, attackSpeed: 0, hp: 0, armor: 0, range: 0, splash: 0, bounces: 0 },
                    damageDealt: 0,
                });
                break;
            }
            case 'train': {
                const owned = ownedUnit(card.unit)!;
                owned.level++;
                if (card.perk === 'reinforce') {
                    owned.bodies += card.amount;
                } else {
                    owned.bonus[card.perk] += card.amount;
                }
                break;
            }
            case 'global': {
                const owned = ownedGlobal(card.global);
                if (owned) {
                    owned.level++;
                    owned.total += card.amount;
                } else {
                    globals.push({ id: card.global, definition: GLOBALS[card.global], level: 1, total: card.amount });
                }
                break;
            }
            case 'heal':
                break;
        }
    }

    function addXp(amount: number) {
        xp += amount * squadMultipliers().xpGain;
        while (xp >= xpToNext(level)) {
            xp -= xpToNext(level);
            level++;
            pendingPicks++;
        }

        dealNextChoice();
    }

    function grantPicks(count: number) {
        pendingPicks += count;
        dealNextChoice();
    }

    function choose(index: number) {
        const card = choice?.[index];
        if (!card) {
            return undefined;
        }

        apply(card);
        pendingPicks--;
        choice = undefined;
        dealNextChoice();
        return card;
    }

    function reroll() {
        if (!choice || charges.reroll <= 0) {
            return false;
        }
        charges.reroll--;
        choice = offer();
        return true;
    }

    function skip() {
        if (!choice || charges.skip <= 0 || units.length === 0) {
            return false;
        }
        charges.skip--;
        pendingPicks--;
        choice = undefined;
        dealNextChoice();

        return true;
    }

    function banish(index: number) {
        const card = choice?.[index];
        if (!card || card.kind === 'heal' || charges.banish <= 0) {
            return false;
        }

        charges.banish--;
        banished.add(card.kind === 'global' ? card.global : card.unit);
        choice = offer();

        return true;
    }

    return {
        units: units as OwnedUnit[],
        globals: globals as OwnedGlobal[],
        charges: charges as typeof charges,
        get level() {
            return level;
        },
        get xp() {
            return xp;
        },
        get xpNeeded() {
            return xpToNext(level);
        },
        get choice() {
            return choice;
        },
        unitStats,
        squadMultipliers,
        addXp,
        grantPicks,
        choose,
        reroll,
        skip,
        banish,
    };
}

export type Progression = ReturnType<typeof createProgression>;
