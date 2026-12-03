import { resolveCombat, type AttackKind, type CombatStats, type UnitCombat, type WeaponId } from './combat';
import type { ModelId } from './models';
import type { UnitPerk } from './upgrades';

export type NumericStat = {
    [Key in keyof CombatStats]: CombatStats[Key] extends number ? Key : never;
}[keyof CombatStats];

export interface UniqueUpgrade {
    name: string;
    effect: string;
    add: { [Key in NumericStat]?: number };
    scale: { [Key in NumericStat]?: number };
}

export interface GateRules {
    maxAmount: number;
    multiplies: boolean;
    weight: number;
}

export interface SquadUnitDefinition {
    name: string;
    model: ModelId;
    scale: number;
    line: 'front' | 'back';
    perPick: number;
    gate: GateRules;
    attack: AttackKind;
    weapon: WeaponId;
    stats: CombatStats;
    items: { [Key in UnitPerk]?: string };
    perks: UnitPerk[];
    unique: UniqueUpgrade;
}

type SquadUnitInput = UnitCombat &
    Pick<SquadUnitDefinition, 'items' | 'unique'> & {
        unit: Pick<SquadUnitDefinition, 'name' | 'model' | 'line' | 'perPick'> &
            Partial<Pick<SquadUnitDefinition, 'scale'>>;
        gate?: Partial<GateRules>;
    };

function squadUnit({ unit, gate, items, unique, ...combat }: SquadUnitInput): SquadUnitDefinition {
    const perks = Object.keys(items) as UnitPerk[];
    const gateRules = { maxAmount: Infinity, multiplies: true, weight: 1, ...gate };

    return { scale: 1, ...unit, gate: gateRules, items, perks, unique, ...resolveCombat(combat) };
}

const squadUnits = {
    footmen: squadUnit({
        unit: { name: 'Footmen', model: 'swordsman', line: 'front', perPick: 2 },
        body: { hp: 270, armorType: 'medium', armor: 2, radius: 0.35 },
        weapon: { attack: 'melee', id: 'blade' },
        hit: { damageType: 'normal', damage: 11, cooldown: 1 },
        items: {
            damage: 'Iron Forged Swords',
            attackSpeed: 'Gloves of Haste',
            hp: 'Periapt of Vitality',
            armor: 'Iron Plating',
        },
        unique: { name: 'Defend', effect: '-20% damage from ranged attacks', add: { defend: 0.2 }, scale: {} },
    }),
    knights: squadUnit({
        unit: { name: 'Knights', model: 'knight', line: 'front', perPick: 1 },
        body: { hp: 660, armorType: 'heavy', armor: 5, radius: 0.45 },
        weapon: { attack: 'melee', id: 'blade' },
        hit: { damageType: 'normal', damage: 24, cooldown: 1.4, splash: 0.9, splashRatio: 0.5 },
        items: {
            damage: 'Mithril Forged Swords',
            attackSpeed: 'Medallion of Courage',
            hp: 'Helm of Valor',
            armor: 'Mithril Plating',
            splash: 'Cleaving Attack',
        },
        unique: { name: 'Animal War Training', effect: '+30% health, +1 armor', add: { armor: 1 }, scale: { hp: 0.3 } },
    }),
    taurens: squadUnit({
        unit: { name: 'Taurens', model: 'bull_warrior', line: 'front', perPick: 1 },
        body: { hp: 780, armorType: 'medium', armor: 2, radius: 0.55 },
        weapon: { attack: 'melee', id: 'club', range: 0.7 },
        hit: { damageType: 'normal', damage: 30, cooldown: 1.8, splash: 1.13, splashRatio: 0.6 },
        items: {
            damage: 'Thorium Melee Weapons',
            attackSpeed: 'Bloodlust',
            hp: 'Belt of Giant Strength',
            splash: 'War Stomp',
        },
        unique: {
            name: 'Pulverize',
            effect: '+30% splash radius, +15% splash damage',
            add: { splashRatio: 0.15 },
            scale: { splash: 0.3 },
        },
    }),
    treants: squadUnit({
        unit: { name: 'Treants', model: 'treant', line: 'front', perPick: 1 },
        body: { hp: 720, armorType: 'heavy', armor: 3, radius: 0.55 },
        weapon: { attack: 'melee', id: 'club' },
        hit: { damageType: 'siege', damage: 34, cooldown: 1.7 },
        items: { damage: 'Strength of the Wild', attackSpeed: 'Roar', hp: 'Barkskin', armor: 'Reinforced Hides' },
        unique: {
            name: "Nature's Blessing",
            effect: '+1% health regen per second, +1 armor',
            add: { regen: 0.01, armor: 1 },
            scale: {},
        },
    }),
    archers: squadUnit({
        unit: { name: 'Archers', model: 'elf_archer', line: 'back', perPick: 3 },
        body: { hp: 135, armorType: 'light', radius: 0.33 },
        weapon: { attack: 'ranged', id: 'arrow', range: 7, projectileSpeed: 16 },
        hit: { damageType: 'pierce', damage: 13, cooldown: 1 },
        items: { damage: 'Strength of the Moon', attackSpeed: 'Slippers of Agility', range: 'Goblin Night Scope' },
        unique: { name: 'Marksmanship', effect: '+12% crit chance', add: { critChance: 0.12 }, scale: {} },
    }),
    huntresses: squadUnit({
        unit: { name: 'Huntresses', model: 'panther_rider', line: 'back', perPick: 2 },
        body: { hp: 240, armorType: 'medium', armor: 1, radius: 0.45 },
        weapon: { attack: 'ranged', id: 'glaive', range: 5, projectileSpeed: 12 },
        hit: { damageType: 'normal', damage: 15, cooldown: 1.3, bounces: 2 },
        items: { damage: 'Improved Strength of the Moon', attackSpeed: "Boots of Quel'Thalas", range: 'Sentinel' },
        unique: { name: 'Moon Glaive', effect: '+1 bounce, +10% damage', add: { bounces: 1 }, scale: { damage: 0.1 } },
    }),
    griffins: squadUnit({
        unit: { name: 'Griffin Riders', model: 'griffin_rider', scale: 1.15, line: 'back', perPick: 1 },
        body: { hp: 390, armorType: 'heavy', armor: 1, radius: 0.6, flying: true },
        weapon: { attack: 'ranged', id: 'hammer', range: 5, projectileSpeed: 12 },
        hit: { damageType: 'magic', damage: 30, cooldown: 1.6, swing: 1 },
        items: {
            damage: 'Claws of Attack',
            attackSpeed: 'Scroll of Haste',
            range: 'Dwarven Long Rifles',
            hp: 'Healthstone',
        },
        unique: { name: 'Storm Hammers', effect: 'Attacks bounce to 1 more enemy', add: { bounces: 1 }, scale: {} },
    }),
    giants: squadUnit({
        unit: { name: 'Rock Giants', model: 'rock_giant', line: 'back', perPick: 1 },
        gate: { maxAmount: 1, multiplies: false, weight: 0.7 },
        body: { hp: 315, armorType: 'fortified', armor: 2, radius: 0.8 },
        weapon: { attack: 'ranged', id: 'boulder', range: 6.5, projectileSpeed: 9 },
        hit: { damageType: 'siege', damage: 95, cooldown: 2.4, swing: 1, splash: 1.3, splashRatio: 1 },
        items: {
            damage: 'Gauntlets of Ogre Strength',
            attackSpeed: 'Berserk',
            splash: 'Earthquake',
        },
        unique: {
            name: 'War Club',
            effect: '+25% damage, +20% splash radius',
            add: {},
            scale: { damage: 0.25, splash: 0.2 },
        },
    }),
};

export type SquadUnitId = keyof typeof squadUnits;
export const SQUAD_UNITS: { [Key in SquadUnitId]: SquadUnitDefinition } = squadUnits;
export const SQUAD_UNIT_IDS = Object.keys(squadUnits) as SquadUnitId[];

export type StartingSquad = { [Key in SquadUnitId]?: number };
