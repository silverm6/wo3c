import { attackRate, type CombatStats } from '@/rulebook/combat';
import {
    SQUAD_UNIT_IDS,
    SQUAD_UNITS,
    type NumericStat,
    type SquadUnitDefinition,
    type SquadUnitId,
} from '@/rulebook/squad';
import type { StatId } from '@/rulebook/stats';
import {
    CHOICE_SIZE,
    GLOBAL_IDS,
    GLOBAL_MAX_LEVEL,
    GLOBAL_SLOTS,
    GLOBALS,
    OFFER_WEIGHTS,
    PERKS,
    RARITIES,
    REINFORCE_CHANCE,
    UNIQUE_MAX_LEVEL,
    UNIT_MAX_LEVEL,
    UNIT_SLOTS,
    xpToNext,
    type GlobalUpgrade,
    type GlobalId,
    type Rarity,
    type UnitPerk,
} from '@/rulebook/upgrades';
import type { Rng } from '@/sim/rng';

export type Card =
    | { kind: 'recruit'; unit: SquadUnitId }
    | { kind: 'reinforce'; unit: SquadUnitId; amount: number }
    | { kind: 'train'; unit: SquadUnitId; perk: UnitPerk; amount: number; rarity: Rarity }
    | { kind: 'unique'; unit: SquadUnitId }
    | { kind: 'global'; global: GlobalId; amount: number; rarity: Rarity }
    | { kind: 'heal' };

export interface OwnedUnit {
    id: SquadUnitId;
    definition: SquadUnitDefinition;
    level: number;
    bodies: number;
    uniqueLevel: number;
    bonus: Record<UnitPerk, number>;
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

export function createProgression(rng: Rng, startingUnit: SquadUnitId) {
    const units: OwnedUnit[] = [];
    const globals: OwnedGlobal[] = [];
    let level = 1;
    let xp = 0;
    let pendingPicks = 0;
    let choice: Card[] | undefined;

    apply({ kind: 'recruit', unit: startingUnit });

    function ownedUnit(id: SquadUnitId) {
        return units.find((owned) => owned.id === id);
    }

    function ownedGlobal(id: GlobalId) {
        return globals.find((owned) => owned.id === id);
    }

    function globalTotal(stat: StatId) {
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
        const stats: CombatStats = {
            ...base,
            hp: base.hp * (1 + bonus.hp),
            armor: base.armor + bonus.armor + globalTotal('armor'),
            damage: base.damage * (1 + bonus.damage + globalTotal('damage')),
            cooldown: base.cooldown / attackRate(bonus.attackSpeed + globalTotal('attackSpeed')),
            range: isRanged ? base.range * (1 + bonus.range + globalTotal('range')) : base.range,
            splash: base.splash * (1 + bonus.splash + globalTotal('splash')),
            critChance: base.critChance + globalTotal('critChance'),
            armorPierce: base.armorPierce + globalTotal('armorPierce'),
            lifesteal: base.lifesteal + globalTotal('lifesteal'),
            slowOnHit: base.slowOnHit + globalTotal('slow'),
            regen: base.regen + globalTotal('regen'),
        };
        const { add, scale } = owned.definition.unique;
        for (const [stat, amount] of Object.entries(add) as [NumericStat, number][]) {
            stats[stat] += amount * owned.uniqueLevel;
        }
        for (const [stat, amount] of Object.entries(scale) as [NumericStat, number][]) {
            stats[stat] *= 1 + amount * owned.uniqueLevel;
        }

        return stats;
    }

    function rollRarity() {
        return rng.weighted(RARITIES, (rarity) => rarity.weight);
    }

    function trainCard({ id: unit, definition, bodies }: OwnedUnit): Card {
        if (bodies === 0 || rng.next() < REINFORCE_CHANCE) {
            return { kind: 'reinforce', unit, amount: definition.perPick };
        }

        const perk = rng.pick(definition.perks);
        const rarity = rollRarity();

        return { kind: 'train', unit, perk, amount: PERKS[perk].amount * rarity.power, rarity };
    }

    function globalCard(global: GlobalId): Card {
        const rarity = rollRarity();

        return { kind: 'global', global, amount: GLOBALS[global].amount * rarity.power, rarity };
    }

    function candidates() {
        const list: Candidate[] = [];
        for (const unit of SQUAD_UNIT_IDS) {
            const owned = ownedUnit(unit);
            if (!owned) {
                if (units.length < UNIT_SLOTS) {
                    list.push({ weight: OFFER_WEIGHTS.recruit, make: () => ({ kind: 'recruit', unit }) });
                }
            } else if (owned.level < UNIT_MAX_LEVEL) {
                list.push({ weight: OFFER_WEIGHTS.train, make: () => trainCard(owned) });
            } else if (owned.bodies > 0 && owned.uniqueLevel < UNIQUE_MAX_LEVEL) {
                list.push({ weight: OFFER_WEIGHTS.unique, make: () => ({ kind: 'unique', unit }) });
            }
        }

        const hasSplash = units.some((owned) => owned.definition.stats.splash > 0);
        const hasRanged = units.some((owned) => owned.definition.attack === 'ranged');
        for (const global of GLOBAL_IDS) {
            const { stat, only } = GLOBALS[global];
            if ((stat === 'splash' && !hasSplash) || (only === 'ranged' && !hasRanged)) {
                continue;
            }

            const owned = ownedGlobal(global);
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
                    uniqueLevel: 0,
                    bonus: { damage: 0, attackSpeed: 0, hp: 0, armor: 0, range: 0, splash: 0 },
                });
                break;
            }
            case 'reinforce': {
                const owned = ownedUnit(card.unit)!;
                owned.level++;
                owned.bodies += card.amount;
                break;
            }
            case 'train': {
                const owned = ownedUnit(card.unit)!;
                owned.level++;
                owned.bonus[card.perk] += card.amount;
                break;
            }
            case 'unique':
                ownedUnit(card.unit)!.uniqueLevel++;
                break;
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
        xp += amount * (1 + globalTotal('xp'));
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

    return {
        units,
        globals,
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
        addXp,
        grantPicks,
        choose,
    };
}

export type Progression = ReturnType<typeof createProgression>;
