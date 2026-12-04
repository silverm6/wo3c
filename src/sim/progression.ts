import { attackRateMultiplier, MAX_EXECUTE_THRESHOLD, type CombatStats } from '../rulebook/combat';
import {
    SQUAD_UNIT_IDS,
    SQUAD_UNITS,
    type NumericStat,
    type SquadUnitDefinition,
    type SquadUnitId,
    type StartingSquad,
} from '../rulebook/squad';
import type { StatId } from '../rulebook/stats';
import {
    CARDS_PER_CHOICE,
    GLOBAL_UPGRADE_IDS,
    GLOBAL_UPGRADE_MAX_LEVEL,
    GLOBAL_UPGRADE_SLOTS,
    GLOBAL_UPGRADES,
    PERKS,
    RARITIES,
    UNIQUE_MAX_LEVEL,
    UNIT_MAX_LEVEL,
    UNIT_SLOTS,
    xpToLevelUp,
    type GlobalUpgrade,
    type GlobalUpgradeId,
    type Rarity,
    type UnitPerk,
} from '../rulebook/upgrades';
import type { Rng } from './rng';

export type Card =
    | { kind: 'train'; unit: SquadUnitId; perk: UnitPerk; amount: number; rarity: Rarity }
    | { kind: 'unique'; unit: SquadUnitId }
    | { kind: 'globalUpgrade'; upgrade: GlobalUpgradeId; amount: number; rarity: Rarity }
    | { kind: 'heal' };

export interface OwnedUnit {
    id: SquadUnitId;
    definition: SquadUnitDefinition;
    level: number;
    bodies: number;
    uniqueLevel: number;
    perkBonus: { [Key in UnitPerk]: number };
}

export interface OwnedGlobalUpgrade {
    id: GlobalUpgradeId;
    definition: GlobalUpgrade;
    level: number;
    bonus: number;
}

type CardFactory = () => Card;

export function createProgression(rng: Rng, startingSquad: StartingSquad) {
    const units: OwnedUnit[] = [];
    const globalUpgrades: OwnedGlobalUpgrade[] = [];
    let level = 1;
    let xp = 0;
    let pendingPicks = 0;
    let offeredCards: Card[] | undefined;

    for (const id of SQUAD_UNIT_IDS) {
        const bodies = startingSquad[id] ?? 0;
        if (bodies > 0) {
            enlist(id, bodies);
        }
    }

    function ownedUnit(id: SquadUnitId) {
        return units.find((owned) => owned.id === id);
    }

    function ownedGlobalUpgrade(id: GlobalUpgradeId) {
        return globalUpgrades.find((owned) => owned.id === id);
    }

    function globalBonus(stat: StatId) {
        let total = 0;
        for (const owned of globalUpgrades) {
            if (owned.definition.stat === stat) {
                total += owned.bonus;
            }
        }

        return total;
    }

    function unitStats(owned: OwnedUnit): CombatStats {
        const base = owned.definition.stats;
        const bonus = owned.perkBonus;
        const isRanged = owned.definition.attack === 'ranged';
        const stats: CombatStats = {
            ...base,
            hp: base.hp * (1 + bonus.hp),
            armor: base.armor + bonus.armor + globalBonus('armor'),
            damage: base.damage * (1 + bonus.damage + globalBonus('damage')),
            attackCooldown: base.attackCooldown / attackRateMultiplier(bonus.attackSpeed + globalBonus('attackSpeed')),
            range: isRanged ? base.range * (1 + bonus.range + globalBonus('range')) : base.range,
            splashRadius: base.splashRadius * (1 + bonus.splash + globalBonus('splash')),
            critChance: base.critChance + globalBonus('critChance'),
            armorPierce: base.armorPierce + globalBonus('armorPierce'),
            lifesteal: base.lifesteal + globalBonus('lifesteal'),
            slowOnHit: base.slowOnHit + globalBonus('slow'),
            regenRate: base.regenRate + globalBonus('regen'),
            chainChance: Math.min(1, base.chainChance + globalBonus('chain')),
            thorns: base.thorns + globalBonus('thorns'),
            deathBurst: base.deathBurst + globalBonus('burst'),
            executeThreshold: Math.min(MAX_EXECUTE_THRESHOLD, base.executeThreshold + globalBonus('execute')),
            multishotChance: isRanged ? Math.min(1, base.multishotChance + globalBonus('multishot')) : 0,
            frenzy: base.frenzy + globalBonus('frenzy'),
        };
        const { flatBonus, percentBonus } = owned.definition.uniqueUpgrade;
        for (const [stat, amount] of Object.entries(flatBonus) as [NumericStat, number][]) {
            stats[stat] += amount * owned.uniqueLevel;
        }
        for (const [stat, amount] of Object.entries(percentBonus) as [NumericStat, number][]) {
            stats[stat] *= 1 + amount * owned.uniqueLevel;
        }

        return stats;
    }

    function rollRarity() {
        return rng.pickWeighted(RARITIES, (rarity) => rarity.weight);
    }

    function trainCard({ id: unit, definition }: OwnedUnit): Card {
        const perk = rng.pick(definition.perks);
        const rarity = rollRarity();

        const amount = PERKS[perk].amount * rarity.power * definition.perkPower;

        return { kind: 'train', unit, perk, amount, rarity };
    }

    function globalUpgradeCard(upgrade: GlobalUpgradeId): Card {
        const rarity = rollRarity();

        return { kind: 'globalUpgrade', upgrade, amount: GLOBAL_UPGRADES[upgrade].amount * rarity.power, rarity };
    }

    function possibleCards() {
        const list: CardFactory[] = [];
        for (const owned of units) {
            if (owned.level < UNIT_MAX_LEVEL) {
                list.push(() => trainCard(owned));
            } else if (owned.uniqueLevel < UNIQUE_MAX_LEVEL) {
                list.push(() => ({ kind: 'unique', unit: owned.id }));
            }
        }

        const hasSplash = units.some((owned) => owned.definition.stats.splashRadius > 0);
        const hasRanged = units.some((owned) => owned.definition.attack === 'ranged');
        for (const upgrade of GLOBAL_UPGRADE_IDS) {
            const { stat, only } = GLOBAL_UPGRADES[upgrade];
            if ((stat === 'splash' && !hasSplash) || (only === 'ranged' && !hasRanged)) {
                continue;
            }

            const owned = ownedGlobalUpgrade(upgrade);
            if (!owned) {
                if (globalUpgrades.length < GLOBAL_UPGRADE_SLOTS) {
                    list.push(() => globalUpgradeCard(upgrade));
                }
            } else if (owned.level < GLOBAL_UPGRADE_MAX_LEVEL) {
                list.push(() => globalUpgradeCard(upgrade));
            }
        }

        return list;
    }

    function dealCards(): Card[] {
        const remaining = possibleCards();
        const cards: Card[] = [];
        while (cards.length < CARDS_PER_CHOICE && remaining.length > 0) {
            const makeCard = rng.pick(remaining);
            remaining.splice(remaining.indexOf(makeCard), 1);
            cards.push(makeCard());
        }
        return cards.length > 0 ? cards : [{ kind: 'heal' }];
    }

    function offerCardsIfPicksPending() {
        if (!offeredCards && pendingPicks > 0) {
            offeredCards = dealCards();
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
            perkBonus: { damage: 0, attackSpeed: 0, hp: 0, armor: 0, range: 0, splash: 0 },
        });
    }

    function countBodies() {
        let total = 0;
        for (const owned of units) {
            total += owned.bodies;
        }

        return total;
    }

    function applyCard(card: Card) {
        switch (card.kind) {
            case 'train': {
                const owned = ownedUnit(card.unit)!;
                owned.level++;
                owned.perkBonus[card.perk] += card.amount;
                break;
            }
            case 'unique':
                ownedUnit(card.unit)!.uniqueLevel++;
                break;
            case 'globalUpgrade': {
                const owned = ownedGlobalUpgrade(card.upgrade);
                if (owned) {
                    owned.level++;
                    owned.bonus += card.amount;
                } else {
                    globalUpgrades.push({
                        id: card.upgrade,
                        definition: GLOBAL_UPGRADES[card.upgrade],
                        level: 1,
                        bonus: card.amount,
                    });
                }
                break;
            }
            case 'heal':
                break;
        }
    }

    function addXp(amount: number) {
        xp += amount * (1 + globalBonus('xp'));
        while (xp >= xpToLevelUp(level)) {
            xp -= xpToLevelUp(level);
            level++;
            pendingPicks++;
        }

        offerCardsIfPicksPending();
    }

    function grantPicks(count: number) {
        pendingPicks += count;
        offerCardsIfPicksPending();
    }

    function chooseCard(index: number) {
        const card = offeredCards?.[index];
        if (!card) {
            return undefined;
        }

        applyCard(card);
        pendingPicks--;
        offeredCards = undefined;
        offerCardsIfPicksPending();
        return card;
    }

    return {
        units,
        globalUpgrades,
        get level() {
            return level;
        },
        get xp() {
            return xp;
        },
        get xpToNextLevel() {
            return xpToLevelUp(level);
        },
        get offeredCards() {
            return offeredCards;
        },
        get totalBodies() {
            return countBodies();
        },
        get hasFreeUnitSlot() {
            return units.length < UNIT_SLOTS;
        },
        ownedUnit,
        unitStats,
        globalBonus,
        enlist,
        addXp,
        grantPicks,
        chooseCard,
    };
}

export type Progression = ReturnType<typeof createProgression>;
