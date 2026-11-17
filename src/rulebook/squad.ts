import { resolveCombat, type AttackKind, type CombatStats, type UnitCombat, type WeaponId } from '@/rulebook/combat';
import type { ModelId } from '@/rulebook/models';
import type { UnitPerk } from '@/rulebook/upgrades';

export type NumericStat = {
    [Key in keyof CombatStats]: CombatStats[Key] extends number ? Key : never;
}[keyof CombatStats];

export interface UniqueUpgrade {
    name: string;
    effect: string;
    add: Partial<Record<NumericStat, number>>;
    scale: Partial<Record<NumericStat, number>>;
}

export interface SquadUnitDefinition {
    name: string;
    model: ModelId;
    scale: number;
    line: 'front' | 'back';
    perPick: number;
    attack: AttackKind;
    weapon: WeaponId;
    stats: CombatStats;
    perks: UnitPerk[];
    unique: UniqueUpgrade;
}

type SquadUnitInput = UnitCombat &
    Pick<SquadUnitDefinition, 'perks' | 'unique'> & {
        unit: Pick<SquadUnitDefinition, 'name' | 'model' | 'line' | 'perPick'> &
            Partial<Pick<SquadUnitDefinition, 'scale'>>;
    };

function squadUnit({ unit, perks, unique, ...combat }: SquadUnitInput): SquadUnitDefinition {
    return { scale: 1, ...unit, perks, unique, ...resolveCombat(combat) };
}

const squadUnits = {
    footmen: squadUnit({
        unit: { name: 'Footmen', model: 'swordsman', line: 'front', perPick: 2 },
        body: { hp: 270, armorType: 'medium', armor: 2, radius: 0.35 },
        weapon: { attack: 'melee', id: 'blade' },
        hit: { damageType: 'normal', damage: 11, cooldown: 1 },
        perks: ['damage', 'attackSpeed', 'hp', 'armor'],
        unique: { name: 'Defend', effect: '-20% damage from ranged attacks', add: { defend: 0.2 }, scale: {} },
    }),
    knights: squadUnit({
        unit: { name: 'Knights', model: 'knight', line: 'front', perPick: 1 },
        body: { hp: 660, armorType: 'heavy', armor: 5, radius: 0.45 },
        weapon: { attack: 'melee', id: 'blade' },
        hit: { damageType: 'normal', damage: 24, cooldown: 1.4, splash: 0.9, splashRatio: 0.5 },
        perks: ['damage', 'attackSpeed', 'hp', 'armor', 'splash'],
        unique: { name: 'Animal War Training', effect: '+30% health, +1 armor', add: { armor: 1 }, scale: { hp: 0.3 } },
    }),
    taurens: squadUnit({
        unit: { name: 'Taurens', model: 'bull_warrior', line: 'front', perPick: 1 },
        body: { hp: 780, armorType: 'medium', armor: 2, radius: 0.55 },
        weapon: { attack: 'melee', id: 'club', range: 0.7 },
        hit: { damageType: 'normal', damage: 30, cooldown: 1.8, splash: 1.3, splashRatio: 0.6 },
        perks: ['damage', 'attackSpeed', 'hp', 'splash'],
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
        perks: ['damage', 'attackSpeed', 'hp', 'armor'],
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
        perks: ['damage', 'attackSpeed', 'range'],
        unique: { name: 'Marksmanship', effect: '+12% crit chance', add: { critChance: 0.12 }, scale: {} },
    }),
    huntresses: squadUnit({
        unit: { name: 'Huntresses', model: 'panther_rider', line: 'back', perPick: 2 },
        body: { hp: 240, armorType: 'medium', armor: 1, radius: 0.45 },
        weapon: { attack: 'ranged', id: 'glaive', range: 5, projectileSpeed: 12 },
        hit: { damageType: 'normal', damage: 15, cooldown: 1.3, bounces: 2 },
        perks: ['damage', 'attackSpeed', 'range'],
        unique: { name: 'Moon Glaive', effect: '+1 bounce, +10% damage', add: { bounces: 1 }, scale: { damage: 0.1 } },
    }),
    griffins: squadUnit({
        unit: { name: 'Griffin Riders', model: 'griffin_rider', scale: 1.15, line: 'back', perPick: 1 },
        body: { hp: 390, armorType: 'heavy', armor: 1, radius: 0.6, flying: true },
        weapon: { attack: 'ranged', id: 'hammer', range: 5, projectileSpeed: 12 },
        hit: { damageType: 'magic', damage: 30, cooldown: 1.6, swing: 1 },
        perks: ['damage', 'attackSpeed', 'range', 'hp'],
        unique: { name: 'Storm Hammers', effect: 'Attacks bounce to 1 more enemy', add: { bounces: 1 }, scale: {} },
    }),
    giants: squadUnit({
        unit: { name: 'Rock Giants', model: 'rock_giant', line: 'back', perPick: 1 },
        body: { hp: 900, armorType: 'fortified', armor: 2, radius: 0.8 },
        weapon: { attack: 'ranged', id: 'boulder', range: 6.5, projectileSpeed: 9 },
        hit: { damageType: 'siege', damage: 95, cooldown: 2.4, swing: 1, splash: 1.3, splashRatio: 1 },
        perks: ['damage', 'attackSpeed', 'splash', 'hp'],
        unique: {
            name: 'War Club',
            effect: '+25% damage, +20% splash radius',
            add: {},
            scale: { damage: 0.25, splash: 0.2 },
        },
    }),
};

export type SquadUnitId = keyof typeof squadUnits;
export const SQUAD_UNITS: Record<SquadUnitId, SquadUnitDefinition> = squadUnits;
export const SQUAD_UNIT_IDS = Object.keys(squadUnits) as SquadUnitId[];
export const STARTING_UNIT: SquadUnitId = 'archers';
