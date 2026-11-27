import { attackRate, type CombatStats } from '@/rulebook/combat';
import { SQUAD_UNITS, type NumericStat, type SquadUnitDefinition, type SquadUnitId } from '@/rulebook/squad';
import type { StatId } from '@/rulebook/stats';
import {
    CHOICE_SIZE,
    GLOBAL_IDS,
    GLOBAL_MAX_LEVEL,
    GLOBAL_SLOTS,
    GLOBALS,
    PERKS,
    RARITIES,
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

type Offer = () => Card;

export function createProgression(rng: Rng, startingUnit: SquadUnitId) {
    const units: OwnedUnit[] = [];
    const globals: OwnedGlobal[] = [];
    let level = 1;
    let xp = 0;
    let pendingPicks = 0;
    let choice: Card[] | undefined;

    enlist(startingUnit, SQUAD_UNITS[startingUnit].perPick);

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

    function trainCard({ id: unit, definition }: OwnedUnit): Card {
        const perk = rng.pick(definition.perks);
        const rarity = rollRarity();

        return { kind: 'train', unit, perk, amount: PERKS[perk].amount * rarity.power, rarity };
    }

    function globalCard(global: GlobalId): Card {
        const rarity = rollRarity();

        return { kind: 'global', global, amount: GLOBALS[global].amount * rarity.power, rarity };
    }

    function candidates() {
        const list: Offer[] = [];
        const fielded = units.filter((owned) => owned.bodies > 0);
        for (const owned of fielded) {
            if (owned.level < UNIT_MAX_LEVEL) {
                list.push(() => trainCard(owned));
            } else if (owned.uniqueLevel < UNIQUE_MAX_LEVEL) {
                list.push(() => ({ kind: 'unique', unit: owned.id }));
            }
        }

        const hasSplash = fielded.some((owned) => owned.definition.stats.splash > 0);
        const hasRanged = fielded.some((owned) => owned.definition.attack === 'ranged');
        for (const global of GLOBAL_IDS) {
            const { stat, only } = GLOBALS[global];
            if ((stat === 'splash' && !hasSplash) || (only === 'ranged' && !hasRanged)) {
                continue;
            }

            const owned = ownedGlobal(global);
            if (!owned) {
                if (globals.length < GLOBAL_SLOTS) {
                    list.push(() => globalCard(global));
                }
            } else if (owned.level < GLOBAL_MAX_LEVEL) {
                list.push(() => globalCard(global));
            }
        }

        return list;
    }

    function offer(): Card[] {
        const pool = candidates();
        const cards: Card[] = [];
        while (cards.length < CHOICE_SIZE && pool.length > 0) {
            const pick = rng.pick(pool);
            pool.splice(pool.indexOf(pick), 1);
            cards.push(pick());
        }
        return cards.length > 0 ? cards : [{ kind: 'heal' }];
    }

    function dealNextChoice() {
        if (!choice && pendingPicks > 0) {
            choice = offer();
        }
    }

    function enlist(id: SquadUnitId, count: number) {
        const owned = ownedUnit(id);
        if (owned) {
            owned.bodies += count;
            return;
        }

        units.push({
            id,
            definition: SQUAD_UNITS[id],
            level: 1,
            bodies: count,
            uniqueLevel: 0,
            bonus: { damage: 0, attackSpeed: 0, hp: 0, armor: 0, range: 0, splash: 0 },
        });
    }

    function totalBodies() {
        let total = 0;
        for (const owned of units) {
            total += owned.bodies;
        }

        return total;
    }

    function apply(card: Card) {
        switch (card.kind) {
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
        get bodies() {
            return totalBodies();
        },
        get hasFreeSlot() {
            return units.length < UNIT_SLOTS;
        },
        ownedUnit,
        unitStats,
        enlist,
        addXp,
        grantPicks,
        choose,
    };
}

export type Progression = ReturnType<typeof createProgression>;
