import { attackRateMultiplier, type CombatStats, type NumericStat } from '../rulebook/combat';
import {
    SQUAD_UNIT_IDS,
    SQUAD_UNITS,
    type SquadUnitDefinition,
    type SquadUnitId,
    type StartingSquad,
} from '../rulebook/squad';
import { ADDED_STATS, SCALED_STATS, STAT_CAPS, type StatId } from '../rulebook/stats';
import {
    CARDS_PER_CHOICE,
    GLOBAL_UPGRADE_IDS,
    GLOBAL_UPGRADE_MAX_LEVEL,
    GLOBAL_UPGRADES,
    MECHANIC_OFFER_WEIGHT,
    PERKS,
    RARITIES,
    UNIT_MAX_LEVEL,
    xpToLevelUp,
    type GlobalUpgrade,
    type GlobalUpgradeId,
    type Rarity,
    type UnitPerk,
} from '../rulebook/upgrades';
import type { Rng } from './rng';

export interface OwnedUnit {
    id: SquadUnitId;
    definition: SquadUnitDefinition;
    level: number;
    troops: number;
    perkBonus: { [Key in StatId]?: number };
}

interface OwnedGlobalUpgrade {
    id: GlobalUpgradeId;
    definition: GlobalUpgrade;
    level: number;
    bonus: number;
}

interface CardOption {
    weight: number;
    make: () => Card;
}

export type Card =
    | { kind: 'train'; unit: SquadUnitId; perk: UnitPerk; amount: number; rarity: Rarity }
    | { kind: 'globalUpgrade'; upgrade: GlobalUpgradeId; amount: number; rarity: Rarity }
    | { kind: 'heal' };

export type Progression = ReturnType<typeof createProgression>;

export function createProgression(rng: Rng, startingSquad: StartingSquad) {
    const units: OwnedUnit[] = [];
    const globalUpgrades: OwnedGlobalUpgrade[] = [];
    let level = 1;
    let xp = 0;
    let pendingPicks = 0;
    let offeredCards: Card[] | undefined;

    for (const id of SQUAD_UNIT_IDS) {
        const troops = startingSquad[id] ?? 0;
        if (troops > 0) {
            enlist(id, troops);
        }
    }

    // Attack speed shortens the time between attacks, with diminishing returns. Health, damage, range and splash radius
    // go up by their bonus as a percentage; other stats like armor and crit chance get the bonus added directly. Some
    // stats are then capped.
    function unitStats(owned: OwnedUnit) {
        const base = owned.definition.stats;
        const attackSpeedBonus = unitBonus(owned, 'attackSpeed');
        const attackRate = attackRateMultiplier(attackSpeedBonus);
        const stats: CombatStats = { ...base, attackCooldown: base.attackCooldown / attackRate };

        for (const stat of SCALED_STATS) {
            stats[stat] *= 1 + unitBonus(owned, stat);
        }
        for (const stat of ADDED_STATS) {
            stats[stat] += unitBonus(owned, stat);
        }
        for (const [stat, cap] of Object.entries(STAT_CAPS) as [NumericStat, number][]) {
            stats[stat] = Math.min(cap, stats[stat]);
        }

        return stats;
    }

    // The unit's own perk bonus for the stat plus every global upgrade for it. Ranged-only upgrades don't count for
    // melee units.
    function unitBonus(owned: OwnedUnit, stat: StatId) {
        const isRanged = owned.definition.attack === 'ranged';
        let total = owned.perkBonus[stat] ?? 0;
        for (const upgrade of globalUpgrades) {
            const { definition } = upgrade;
            if (definition.stat === stat && (isRanged || definition.only !== 'ranged')) {
                total += upgrade.bonus;
            }
        }

        return total;
    }

    function enlist(id: SquadUnitId, count: number) {
        const owned = ownedUnit(id);
        if (owned !== undefined) {
            owned.troops += count;
            return owned;
        }

        const recruited: OwnedUnit = {
            id,
            definition: SQUAD_UNITS[id],
            level: 1,
            troops: count,
            perkBonus: {},
        };
        units.push(recruited);

        return recruited;
    }

    function countTroops() {
        let total = 0;
        for (const owned of units) {
            total += owned.troops;
        }

        return total;
    }

    // XP gained goes up by the XP bonus. Each time it fills the level's threshold, the rest carries over, the level
    // goes up and one pick is added.
    function addXp(amount: number) {
        xp += amount * (1 + globalBonus('xp'));
        let needed = xpToLevelUp(level);
        while (xp >= needed) {
            xp -= needed;
            level++;
            pendingPicks++;
            needed = xpToLevelUp(level);
        }

        offerCardsIfPicksPending();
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

    function grantPicks(count: number) {
        pendingPicks += count;
        offerCardsIfPicksPending();
    }

    function chooseCard(index: number) {
        const card = offeredCards?.[index];
        if (card === undefined) {
            return undefined;
        }

        applyCard(card);
        pendingPicks--;
        offeredCards = undefined;
        offerCardsIfPicksPending();

        return card;
    }

    function offerCardsIfPicksPending() {
        if (offeredCards === undefined && pendingPicks > 0) {
            offeredCards = dealCards();
        }
    }

    // Picks up to 3 different cards, favouring the more likely ones. If none are left, offers a single heal card.
    function dealCards(): Card[] {
        const remaining = possibleCards();
        const cards: Card[] = [];
        while (cards.length < CARDS_PER_CHOICE && remaining.length > 0) {
            const option = rng.pickWeighted(remaining, (candidate) => candidate.weight);
            const optionIndex = remaining.indexOf(option);
            remaining.splice(optionIndex, 1);
            const card = option.make();
            cards.push(card);
        }

        return cards.length > 0 ? cards : [{ kind: 'heal' }];
    }

    // One train card for each unit not at max level, and one card for each global upgrade not at max level. Upgrades
    // that add a new mechanic come up much less often than the rest. Splash radius upgrades are left out while no unit
    // has splash, and ranged-only upgrades while no unit is ranged.
    function possibleCards() {
        const list: CardOption[] = [];
        for (const owned of units) {
            if (owned.level < UNIT_MAX_LEVEL) {
                list.push({ weight: 1, make: () => trainCard(owned) });
            }
        }

        const hasSplash = units.some((owned) => owned.definition.stats.splashRadius > 0);
        const hasRanged = units.some((owned) => owned.definition.attack === 'ranged');
        for (const upgrade of GLOBAL_UPGRADE_IDS) {
            const { stat, only, mechanic } = GLOBAL_UPGRADES[upgrade];
            if ((stat === 'splashRadius' && !hasSplash) || (only === 'ranged' && !hasRanged)) {
                continue;
            }

            const ownedLevel = ownedGlobalUpgrade(upgrade)?.level ?? 0;
            if (ownedLevel < GLOBAL_UPGRADE_MAX_LEVEL) {
                list.push({
                    weight: mechanic === true ? MECHANIC_OFFER_WEIGHT : 1,
                    make: () => globalUpgradeCard(upgrade),
                });
            }
        }

        return list;
    }

    // Picks a random perk of the unit. Its strength is the perk's base amount, raised by rarity and by how strongly
    // that unit gains perks.
    function trainCard({ id: unit, definition }: OwnedUnit): Card {
        const perk = rng.pick(definition.perks);
        const rarity = rollRarity();

        const amount = PERKS[perk].amount * rarity.power * definition.perkPower;

        return { kind: 'train', unit, perk, amount, rarity };
    }

    // Its strength is the upgrade's base amount, raised by rarity.
    function globalUpgradeCard(upgrade: GlobalUpgradeId): Card {
        const rarity = rollRarity();

        return { kind: 'globalUpgrade', upgrade, amount: GLOBAL_UPGRADES[upgrade].amount * rarity.power, rarity };
    }

    function rollRarity() {
        return rng.pickWeighted(RARITIES, (rarity) => rarity.weight);
    }

    function applyCard(card: Card) {
        switch (card.kind) {
            case 'train': {
                const owned = ownedUnit(card.unit)!;
                owned.level++;
                owned.perkBonus[card.perk] = (owned.perkBonus[card.perk] ?? 0) + card.amount;
                break;
            }
            case 'globalUpgrade': {
                const owned = ownedGlobalUpgrade(card.upgrade);
                if (owned !== undefined) {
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

    function ownedUnit(id: SquadUnitId) {
        return units.find((owned) => owned.id === id);
    }

    function ownedGlobalUpgrade(id: GlobalUpgradeId) {
        return globalUpgrades.find((owned) => owned.id === id);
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
        get totalTroops() {
            return countTroops();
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
