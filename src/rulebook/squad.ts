import { withCombatDefaults, type AttackKind, type CombatStats, type UnitCombat, type WeaponId } from './combat';
import type { ModelId } from './models';
import type { UnitPerk } from './upgrades';

export type NumericStat = {
    [Key in keyof CombatStats]: CombatStats[Key] extends number ? Key : never;
}[keyof CombatStats];

export interface UniqueUpgrade {
    name: string;
    effect: string;
    flatBonus: { [Key in NumericStat]?: number };
    percentBonus: { [Key in NumericStat]?: number };
}

export interface GateRules {
    maxBodies: number;
    canMultiply: boolean;
    offerWeight: number;
}

export type FormationLine = 'front' | 'back' | 'rear';

export interface SquadUnitDefinition {
    name: string;
    model: ModelId;
    modelScale: number;
    formationLine: FormationLine;
    bodiesPerPick: number;
    gate: GateRules;
    attack: AttackKind;
    weapon: WeaponId;
    stats: CombatStats;
    perkItemNames: { [Key in UnitPerk]?: string };
    perks: UnitPerk[];
    perkPower: number;
    uniqueUpgrade: UniqueUpgrade;
}

type SquadUnitInput = UnitCombat &
    Pick<SquadUnitDefinition, 'perkItemNames' | 'uniqueUpgrade'> & {
        unit: Pick<SquadUnitDefinition, 'name' | 'model' | 'formationLine' | 'bodiesPerPick'> &
            Partial<Pick<SquadUnitDefinition, 'modelScale' | 'perkPower'>>;
        gate?: Partial<GateRules>;
    };

function defineSquadUnit({ unit, gate, perkItemNames, uniqueUpgrade, ...combat }: SquadUnitInput): SquadUnitDefinition {
    const perks = Object.keys(perkItemNames) as UnitPerk[];
    const gateRules: GateRules = { maxBodies: Infinity, canMultiply: true, offerWeight: 1, ...gate };

    return {
        modelScale: 1,
        perkPower: 1,
        ...unit,
        gate: gateRules,
        perkItemNames,
        perks,
        uniqueUpgrade,
        ...withCombatDefaults(combat),
    };
}

const squadUnits = {
    footmen: defineSquadUnit({
        unit: { name: 'Footmen', model: 'swordsman', formationLine: 'front', bodiesPerPick: 2 },
        body: { hp: 243, armorType: 'medium', armor: 2, radius: 0.35 },
        weapon: { attack: 'melee', id: 'blade' },
        hit: { damageType: 'normal', damage: 11, attackCooldown: 1 },
        perkItemNames: {
            damage: 'Iron Forged Swords',
            attackSpeed: 'Gloves of Haste',
            hp: 'Periapt of Vitality',
            armor: 'Iron Plating',
        },
        uniqueUpgrade: {
            name: 'Defend',
            effect: '-20% damage from ranged attacks',
            flatBonus: { projectileBlock: 0.2 },
            percentBonus: {},
        },
    }),
    knights: defineSquadUnit({
        unit: { name: 'Knights', model: 'knight', formationLine: 'front', bodiesPerPick: 1 },
        body: { hp: 594, armorType: 'heavy', armor: 5, radius: 0.45 },
        weapon: { attack: 'melee', id: 'blade' },
        hit: { damageType: 'normal', damage: 24, attackCooldown: 1.4, splashRadius: 0.81, splashDamageRatio: 0.5 },
        perkItemNames: {
            damage: 'Mithril Forged Swords',
            attackSpeed: 'Medallion of Courage',
            hp: 'Helm of Valor',
            armor: 'Mithril Plating',
            splash: 'Cleaving Attack',
        },
        uniqueUpgrade: {
            name: 'Animal War Training',
            effect: '+30% health, +1 armor',
            flatBonus: { armor: 1 },
            percentBonus: { hp: 0.3 },
        },
    }),
    taurens: defineSquadUnit({
        unit: { name: 'Taurens', model: 'bull_warrior', formationLine: 'front', bodiesPerPick: 1 },
        body: { hp: 702, armorType: 'medium', armor: 2, radius: 0.55 },
        weapon: { attack: 'melee', id: 'club', range: 0.7 },
        hit: { damageType: 'normal', damage: 30, attackCooldown: 1.8, splashRadius: 1.13, splashDamageRatio: 0.6 },
        perkItemNames: {
            damage: 'Thorium Melee Weapons',
            attackSpeed: 'Bloodlust',
            hp: 'Belt of Giant Strength',
            splash: 'War Stomp',
        },
        uniqueUpgrade: {
            name: 'Pulverize',
            effect: '+30% splash radius, +15% splash damage',
            flatBonus: { splashDamageRatio: 0.15 },
            percentBonus: { splashRadius: 0.3 },
        },
    }),
    treants: defineSquadUnit({
        unit: { name: 'Treants', model: 'treant', formationLine: 'front', bodiesPerPick: 1 },
        body: { hp: 648, armorType: 'heavy', armor: 3, radius: 0.55 },
        weapon: { attack: 'melee', id: 'club' },
        hit: { damageType: 'siege', damage: 34, attackCooldown: 1.7 },
        perkItemNames: {
            damage: 'Strength of the Wild',
            attackSpeed: 'Roar',
            hp: 'Barkskin',
            armor: 'Reinforced Hides',
        },
        uniqueUpgrade: {
            name: "Nature's Blessing",
            effect: '+1% health regen per second, +1 armor',
            flatBonus: { regenRate: 0.01, armor: 1 },
            percentBonus: {},
        },
    }),
    archers: defineSquadUnit({
        unit: { name: 'Archers', model: 'elf_archer', formationLine: 'back', bodiesPerPick: 3 },
        body: { hp: 135, armorType: 'light', radius: 0.33 },
        weapon: { attack: 'ranged', id: 'arrow', range: 7, projectileSpeed: 16 },
        hit: { damageType: 'pierce', damage: 13, attackCooldown: 1 },
        perkItemNames: {
            damage: 'Strength of the Moon',
            attackSpeed: 'Slippers of Agility',
            range: 'Goblin Night Scope',
        },
        uniqueUpgrade: {
            name: 'Marksmanship',
            effect: '+12% crit chance',
            flatBonus: { critChance: 0.12 },
            percentBonus: {},
        },
    }),
    huntresses: defineSquadUnit({
        unit: { name: 'Huntresses', model: 'panther_rider', formationLine: 'back', bodiesPerPick: 2 },
        body: { hp: 240, armorType: 'medium', armor: 1, radius: 0.45 },
        weapon: { attack: 'ranged', id: 'glaive', range: 5, projectileSpeed: 12 },
        hit: { damageType: 'normal', damage: 15, attackCooldown: 1.3, bounceCount: 2, seeksNewTarget: true },
        perkItemNames: {
            damage: 'Improved Strength of the Moon',
            attackSpeed: "Boots of Quel'Thalas",
            range: 'Sentinel',
        },
        uniqueUpgrade: {
            name: 'Moon Glaive',
            effect: '+1 bounce, +10% damage',
            flatBonus: { bounceCount: 1 },
            percentBonus: { damage: 0.1 },
        },
    }),
    griffins: defineSquadUnit({
        unit: {
            name: 'Griffin Riders',
            model: 'griffin_rider',
            modelScale: 1.15,
            formationLine: 'back',
            bodiesPerPick: 1,
        },
        body: { hp: 390, armorType: 'heavy', armor: 1, radius: 0.6, flying: true },
        weapon: { attack: 'ranged', id: 'hammer', range: 5, projectileSpeed: 12 },
        hit: { damageType: 'magic', damage: 30, attackCooldown: 1.6, swingTime: 1 },
        perkItemNames: {
            damage: 'Claws of Attack',
            attackSpeed: 'Scroll of Haste',
            range: 'Dwarven Long Rifles',
            hp: 'Healthstone',
        },
        uniqueUpgrade: {
            name: 'Storm Hammers',
            effect: 'Attacks bounce to 1 more enemy',
            flatBonus: { bounceCount: 1 },
            percentBonus: {},
        },
    }),
    giants: defineSquadUnit({
        unit: {
            name: 'Rock Giants',
            model: 'rock_giant',
            formationLine: 'rear',
            bodiesPerPick: 1,
            perkPower: 0.65,
        },
        gate: { maxBodies: 1, canMultiply: false, offerWeight: 0.525 },
        body: { hp: 220, armorType: 'fortified', armor: 2, radius: 0.8 },
        weapon: { attack: 'ranged', id: 'boulder', range: 6.5, projectileSpeed: 9 },
        hit: {
            damageType: 'siege',
            damage: 95,
            attackCooldown: 2.4,
            swingTime: 1,
            splashRadius: 1.3,
            splashDamageRatio: 1,
        },
        perkItemNames: {
            damage: 'Gauntlets of Ogre Strength',
            attackSpeed: 'Berserk',
            splash: 'Earthquake',
        },
        uniqueUpgrade: {
            name: 'War Club',
            effect: '+16% damage, +13% splash radius',
            flatBonus: {},
            percentBonus: { damage: 0.16, splashRadius: 0.13 },
        },
    }),
};

export type SquadUnitId = keyof typeof squadUnits;
export const SQUAD_UNITS: { [Key in SquadUnitId]: SquadUnitDefinition } = squadUnits;
export const SQUAD_UNIT_IDS = Object.keys(squadUnits) as SquadUnitId[];

export type StartingSquad = { [Key in SquadUnitId]?: number };

export const STARTING_SQUAD: StartingSquad = { archers: SQUAD_UNITS.archers.bodiesPerPick };
