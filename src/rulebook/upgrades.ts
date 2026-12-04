import type { StatId } from './stats';

export interface Rarity {
    id: 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';
    weight: number;
    power: number;
}

export const RARITIES: [Rarity, ...Rarity[]] = [
    { id: 'common', weight: 60, power: 1 },
    { id: 'uncommon', weight: 25, power: 1.3 },
    { id: 'rare', weight: 10, power: 1.6 },
    { id: 'epic', weight: 4, power: 2 },
    { id: 'legendary', weight: 1, power: 2.5 },
];

export interface UnitPerkDefinition {
    amount: number;
}

const perks = {
    damage: { amount: 0.15 },
    attackSpeed: { amount: 0.15 },
    hp: { amount: 0.2 },
    armor: { amount: 1 },
    range: { amount: 0.3 },
    splashRadius: { amount: 0.15 },
} satisfies { [Key in StatId]?: UnitPerkDefinition };

export type UnitPerk = keyof typeof perks;
export const PERKS: { [Key in UnitPerk]: UnitPerkDefinition } = perks;

export interface GlobalUpgrade {
    name: string;
    stat: StatId;
    amount: number;
    only?: 'ranged';
}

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
    lightning: { name: 'Orb of Lightning', stat: 'chainChance', amount: 0.08 },
    barricades: { name: 'Spiked Barricades', stat: 'thorns', amount: 0.15 },
    fire: { name: 'Orb of Fire', stat: 'deathBurst', amount: 0.05 },
    death: { name: 'Orb of Death', stat: 'executeThreshold', amount: 0.04 },
    barrage: { name: 'Barrage', stat: 'multishotChance', amount: 0.1, only: 'ranged' },
    callToArms: { name: 'Call to Arms', stat: 'gates', amount: 0.12 },
    unholyFrenzy: { name: 'Unholy Frenzy', stat: 'frenzy', amount: 0.2 },
} satisfies { [key: string]: GlobalUpgrade };

export type GlobalUpgradeId = keyof typeof globalUpgrades;
export const GLOBAL_UPGRADES: { [Key in GlobalUpgradeId]: GlobalUpgrade } = globalUpgrades;
export const GLOBAL_UPGRADE_IDS = Object.keys(globalUpgrades) as GlobalUpgradeId[];

export const UNIT_SLOTS = 5;
export const GLOBAL_UPGRADE_SLOTS = 5;
export const UNIT_MAX_LEVEL = 8;
export const UNIQUE_MAX_LEVEL = 3;
export const GLOBAL_UPGRADE_MAX_LEVEL = 5;
export const CARDS_PER_CHOICE = 3;
export const CHEST_PICKS = { min: 1, max: 3 };

export function xpToLevelUp(level: number) {
    const levelsGained = level - 1;
    return Math.round(5 + 5 * levelsGained + 0.6 * levelsGained * levelsGained);
}
