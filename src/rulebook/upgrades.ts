import type { StatId } from './stats';

export interface Rarity {
    id: 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';
    weight: number;
    power: number;
}

export interface GlobalUpgrade {
    name: string;
    stat: StatId;
    amount: number;
    only?: 'ranged';
    mechanic?: true;
}

interface UnitPerkDefinition {
    amount: number;
}

export type UnitPerk = keyof typeof perks;
export type GlobalUpgradeId = keyof typeof globalUpgrades;

const perks = {
    damage: { amount: 0.15 },
    attackSpeed: { amount: 0.15 },
    hp: { amount: 0.2 },
    armor: { amount: 1 },
    range: { amount: 0.3 },
    splashRadius: { amount: 0.15 },
} satisfies { [Key in StatId]?: UnitPerkDefinition };

const globalUpgrades = {
    drums: { name: 'Warsong Battle Drums', stat: 'damage', amount: 0.05 },
    janggo: { name: 'Ancient Janggo of Endurance', stat: 'attackSpeed', amount: 0.05 },
    horn: { name: 'Lion Horn of Stormwind', stat: 'armor', amount: 0.5 },
    bows: { name: 'Improved Bows', stat: 'range', amount: 0.12, only: 'ranged' },
    inferno: { name: 'Inferno Stone', stat: 'splashRadius', amount: 0.06 },
    blade: { name: "Assassin's Blade", stat: 'critChance', amount: 0.03 },
    corruption: { name: 'Orb of Corruption', stat: 'armorPierce', amount: 0.8 },
    tome: { name: 'Tome of Experience', stat: 'xp', amount: 0.06 },
    chimes: { name: 'Scourge Bone Chimes', stat: 'lifesteal', amount: 0.03 },
    regeneration: { name: 'Ring of Regeneration', stat: 'regenRate', amount: 0.004 },
    frost: { name: 'Orb of Frost', stat: 'slowOnHit', amount: 0.06 },
    lightning: { name: 'Orb of Lightning', stat: 'chainChance', amount: 0.08, mechanic: true },
    barricades: { name: 'Spiked Barricades', stat: 'thorns', amount: 0.15, mechanic: true },
    fire: { name: 'Orb of Fire', stat: 'deathBurst', amount: 0.05, mechanic: true },
    death: { name: 'Orb of Death', stat: 'executeThreshold', amount: 0.04, mechanic: true },
    barrage: { name: 'Barrage', stat: 'multishotChance', amount: 0.1, only: 'ranged', mechanic: true },
    callToArms: { name: 'Call to Arms', stat: 'reinforcements', amount: 0.12, mechanic: true },
    unholyFrenzy: { name: 'Unholy Frenzy', stat: 'frenzy', amount: 0.2, mechanic: true },
} satisfies { [key: string]: GlobalUpgrade };

export const RARITIES: [Rarity, ...Rarity[]] = [
    { id: 'common', weight: 60, power: 1 },
    { id: 'uncommon', weight: 25, power: 1.3 },
    { id: 'rare', weight: 10, power: 1.6 },
    { id: 'epic', weight: 4, power: 2 },
    { id: 'legendary', weight: 1, power: 2.5 },
];

export const PERKS: { [Key in UnitPerk]: UnitPerkDefinition } = perks;
export const MECHANIC_OFFER_WEIGHT = 0.13;
export const GLOBAL_UPGRADES: { [Key in GlobalUpgradeId]: GlobalUpgrade } = globalUpgrades;
export const GLOBAL_UPGRADE_IDS = Object.keys(globalUpgrades) as GlobalUpgradeId[];
export const UNIT_MAX_LEVEL = 8;
export const GLOBAL_UPGRADE_MAX_LEVEL = 5;
export const CARDS_PER_CHOICE = 3;
export const CHEST_PICKS = { min: 1, max: 3 };
export const SLOW_LEVELING_FROM_LEVEL = 29;
export const SLOW_LEVELING_WAIT_MULTIPLIER = 2;

// Level 1 needs 5 XP, and each level after needs more than the one before, with the step growing as levels go up. Level
// 2 needs 11, level 5 needs 35, level 10 needs 99.
export function xpToLevelUp(level: number) {
    if (level < SLOW_LEVELING_FROM_LEVEL) {
        return Math.round(xpOnBaseCurve(level));
    }

    const slowLevelsGained = level - SLOW_LEVELING_FROM_LEVEL;
    const equivalentLevel = SLOW_LEVELING_FROM_LEVEL + slowLevelsGained * SLOW_LEVELING_WAIT_MULTIPLIER;

    return Math.round(xpOnBaseCurve(equivalentLevel) * SLOW_LEVELING_WAIT_MULTIPLIER);
}

function xpOnBaseCurve(level: number) {
    const levelsGained = level - 1;

    return 5 + 5 * levelsGained + 0.6 * levelsGained * levelsGained;
}
