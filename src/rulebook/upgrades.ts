import type { StatId } from '@/rulebook/stats';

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
    name: string;
    amount: number;
}

const perks = {
    damage: { name: 'Claws of Attack', amount: 0.15 },
    attackSpeed: { name: 'Gloves of Haste', amount: 0.15 },
    hp: { name: 'Periapt of Vitality', amount: 0.2 },
    armor: { name: 'Ring of Protection', amount: 1 },
    range: { name: 'Goblin Night Scope', amount: 0.1 },
    splash: { name: 'Orb of Fire', amount: 0.15 },
} satisfies Partial<Record<StatId, UnitPerkDefinition>>;

export type UnitPerk = keyof typeof perks;
export const PERKS: Record<UnitPerk, UnitPerkDefinition> = perks;
export const REINFORCE_CHANCE = 0.15;

export interface GlobalUpgrade {
    name: string;
    stat: StatId;
    amount: number;
    only?: 'ranged';
}

const globals = {
    drums: { name: 'Warsong Battle Drums', stat: 'damage', amount: 0.05 },
    janggo: { name: 'Ancient Janggo of Endurance', stat: 'attackSpeed', amount: 0.05 },
    horn: { name: 'Lion Horn of Stormwind', stat: 'armor', amount: 0.5 },
    bows: { name: 'Improved Bows', stat: 'range', amount: 0.04, only: 'ranged' },
    inferno: { name: 'Inferno Stone', stat: 'splash', amount: 0.06 },
    blade: { name: "Assassin's Blade", stat: 'critChance', amount: 0.03 },
    corruption: { name: 'Orb of Corruption', stat: 'armorPierce', amount: 0.8 },
    tome: { name: 'Tome of Experience', stat: 'xp', amount: 0.06 },
    chimes: { name: 'Scourge Bone Chimes', stat: 'lifesteal', amount: 0.03 },
    regeneration: { name: 'Ring of Regeneration', stat: 'regen', amount: 0.004 },
    frost: { name: 'Orb of Frost', stat: 'slow', amount: 0.06 },
} satisfies Record<string, GlobalUpgrade>;

export type GlobalId = keyof typeof globals;
export const GLOBALS: Record<GlobalId, GlobalUpgrade> = globals;
export const GLOBAL_IDS = Object.keys(globals) as GlobalId[];

export const UNIT_SLOTS = 5;
export const GLOBAL_SLOTS = 5;
export const UNIT_MAX_LEVEL = 8;
export const UNIQUE_MAX_LEVEL = 3;
export const GLOBAL_MAX_LEVEL = 5;
export const CHOICE_SIZE = 3;
export const CHEST_PICKS = { min: 1, max: 3 };

export const OFFER_WEIGHTS = {
    recruit: 0.3,
    train: 1.4,
    unique: 0.5,
    newGlobal: 0.7,
    globalLevel: 1,
};

export function xpToNext(level: number) {
    const levelsGained = level - 1;
    return Math.round(5 + 5 * levelsGained + 0.6 * levelsGained * levelsGained);
}
