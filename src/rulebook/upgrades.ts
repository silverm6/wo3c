import type { CombatStats } from '@/rulebook/combat';
import type { ModelId } from '@/rulebook/models';
import type { SquadUnitId, UnitPerk } from '@/rulebook/squad';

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

export type ScaledPerk = Exclude<UnitPerk, 'reinforce'>;

export interface PerkScaling {
  amount: number;
  whole: boolean;
}

export const PERKS: Record<ScaledPerk, PerkScaling> = {
  damage: { amount: 0.15, whole: false },
  attackSpeed: { amount: 0.12, whole: false },
  hp: { amount: 0.2, whole: false },
  armor: { amount: 1, whole: false },
  range: { amount: 0.1, whole: false },
  splash: { amount: 0.15, whole: false },
  bounces: { amount: 1, whole: true },
};

export type GlobalStat =
  | 'damage'
  | 'attackSpeed'
  | 'hp'
  | 'armor'
  | 'range'
  | 'splash'
  | 'critChance'
  | 'armorPierce'
  | 'pickup'
  | 'xp'
  | 'squadSpeed'
  | 'respawn';

export interface GlobalUpgrade {
  name: string;
  stat: GlobalStat;
  amount: number;
}

const globals = {
  might: { name: 'Might', stat: 'damage', amount: 0.1 },
  haste: { name: 'Haste', stat: 'attackSpeed', amount: 0.08 },
  fortitude: { name: 'Fortitude', stat: 'hp', amount: 0.15 },
  plating: { name: 'Plating', stat: 'armor', amount: 1 },
  reach: { name: 'Reach', stat: 'range', amount: 0.08 },
  blast: { name: 'Blast', stat: 'splash', amount: 0.12 },
  precision: { name: 'Precision', stat: 'critChance', amount: 0.05 },
  penetration: { name: 'Penetration', stat: 'armorPierce', amount: 1.5 },
  magnet: { name: 'Magnet', stat: 'pickup', amount: 0.3 },
  wisdom: { name: 'Wisdom', stat: 'xp', amount: 0.1 },
  swiftness: { name: 'Swiftness', stat: 'squadSpeed', amount: 0.12 },
  rally: { name: 'Rally', stat: 'respawn', amount: 0.15 },
} satisfies Record<string, GlobalUpgrade>;

export type GlobalId = keyof typeof globals;
export const GLOBALS: Record<GlobalId, GlobalUpgrade> = globals;
export const GLOBAL_IDS = Object.keys(globals) as GlobalId[];

export interface Evolution {
  unit: SquadUnitId;
  requires: GlobalId;
  name: string;
  model?: ModelId;
  evolve: (stats: CombatStats) => CombatStats;
}

export const EVOLUTIONS: Evolution[] = [
  {
    unit: 'archers',
    requires: 'penetration',
    name: 'Rangers',
    evolve: (stats) => ({ ...stats, passThrough: stats.passThrough + 99, damage: stats.damage * 1.2 }),
  },
  {
    unit: 'giants',
    requires: 'blast',
    name: 'Mountain Kings',
    evolve: (stats) => ({ ...stats, splash: stats.splash * 1.5, damage: stats.damage * 1.3 }),
  },
  {
    unit: 'footmen',
    requires: 'plating',
    name: 'Defenders',
    model: 'knight',
    evolve: (stats) => ({ ...stats, armor: stats.armor + 4, hp: stats.hp * 1.5 }),
  },
  {
    unit: 'huntresses',
    requires: 'haste',
    name: 'Sentinels',
    evolve: (stats) => ({ ...stats, bounces: stats.bounces + 3 }),
  },
  {
    unit: 'griffins',
    requires: 'might',
    name: 'Storm Riders',
    evolve: (stats) => ({ ...stats, splash: 1, splashRatio: 1 }),
  },
];

export const UNIT_SLOTS = 5;
export const GLOBAL_SLOTS = 5;
export const UNIT_MAX_LEVEL = 8;
export const GLOBAL_MAX_LEVEL = 5;
export const CHOICE_SIZE = 3;
export const CHARGES = { reroll: 2, skip: 2, banish: 2 } as const;
export const CHEST_PICKS = { min: 1, max: 3 } as const;

export const OFFER_WEIGHTS = {
  recruit: 1,
  train: 1.4,
  evolve: 4,
  newGlobal: 0.7,
  globalLevel: 1,
} as const;

export function xpToNext(level: number) {
  const levelsGained = level - 1;
  return Math.round(5 + 5 * levelsGained + 0.6 * levelsGained * levelsGained);
}
