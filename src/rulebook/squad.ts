import { withCombatDefaults, type AttackKind, type CombatStats, type UnitCombat, type WeaponId } from './combat';
import type { ModelId } from './models';
import type { UnitPerk } from './upgrades';

export interface ReinforcementRules {
    maxTroops: number;
    canMultiply: boolean;
    offerWeight: number;
}

export interface SquadUnitDefinition {
    name: string;
    model: ModelId;
    modelScale: number;
    formationLine: FormationLine;
    troopsPerPick: number;
    reinforcement: ReinforcementRules;
    attack: AttackKind;
    weapon: WeaponId;
    stats: CombatStats;
    perkItemNames: { [Key in UnitPerk]?: string };
    perks: UnitPerk[];
    perkPower: number;
}

export type FormationLine = 'front' | 'back' | 'rear';
export type SquadUnitId = keyof typeof squadUnits;
export type StartingSquad = { [Key in SquadUnitId]?: number };

type SquadUnitInput = UnitCombat &
    Pick<SquadUnitDefinition, 'perkItemNames'> & {
        unit: Pick<SquadUnitDefinition, 'name' | 'model' | 'formationLine' | 'troopsPerPick'> &
            Partial<Pick<SquadUnitDefinition, 'modelScale' | 'perkPower'>>;
        reinforcement?: Partial<ReinforcementRules>;
    };

const squadUnits = {
    footmen: defineSquadUnit({
        unit: { name: 'Footmen', model: 'swordsman', formationLine: 'front', troopsPerPick: 2 },
        body: { hp: 243, armorType: 'medium', armor: 2, radius: 0.35 },
        weapon: { attack: 'melee', id: 'blade' },
        hit: { damageType: 'normal', damage: 11, attackCooldown: 1 },
        perkItemNames: {
            damage: 'Iron Forged Swords',
            attackSpeed: 'Gloves of Haste',
            hp: 'Periapt of Vitality',
            armor: 'Iron Plating',
        },
    }),
    knights: defineSquadUnit({
        unit: { name: 'Knights', model: 'knight', formationLine: 'front', troopsPerPick: 1 },
        body: { hp: 594, armorType: 'heavy', armor: 5, radius: 0.45 },
        weapon: { attack: 'melee', id: 'blade' },
        hit: { damageType: 'normal', damage: 24, attackCooldown: 1.4, splashRadius: 0.81, splashDamageRatio: 0.5 },
        perkItemNames: {
            damage: 'Mithril Forged Swords',
            attackSpeed: 'Medallion of Courage',
            hp: 'Helm of Valor',
            armor: 'Mithril Plating',
            splashRadius: 'Cleaving Attack',
        },
    }),
    taurens: defineSquadUnit({
        unit: { name: 'Taurens', model: 'bull_warrior', formationLine: 'front', troopsPerPick: 1 },
        body: { hp: 702, armorType: 'medium', armor: 2, radius: 0.55 },
        weapon: { attack: 'melee', id: 'club', range: 0.7 },
        hit: { damageType: 'normal', damage: 30, attackCooldown: 1.8, splashRadius: 1.13, splashDamageRatio: 0.6 },
        perkItemNames: {
            damage: 'Thorium Melee Weapons',
            attackSpeed: 'Bloodlust',
            hp: 'Belt of Giant Strength',
            splashRadius: 'War Stomp',
        },
    }),
    treants: defineSquadUnit({
        unit: { name: 'Treants', model: 'treant', formationLine: 'front', troopsPerPick: 1 },
        body: { hp: 648, armorType: 'heavy', armor: 3, radius: 0.55 },
        weapon: { attack: 'melee', id: 'club' },
        hit: { damageType: 'siege', damage: 34, attackCooldown: 1.7 },
        perkItemNames: {
            damage: 'Strength of the Wild',
            attackSpeed: 'Roar',
            hp: 'Barkskin',
            armor: 'Reinforced Hides',
        },
    }),
    archers: defineSquadUnit({
        unit: { name: 'Archers', model: 'elf_archer', formationLine: 'back', troopsPerPick: 3 },
        body: { hp: 135, armorType: 'light', radius: 0.33 },
        weapon: { attack: 'ranged', id: 'arrow', range: 7, projectileSpeed: 16 },
        hit: { damageType: 'pierce', damage: 13, attackCooldown: 1, retargets: 'onRelease' },
        perkItemNames: {
            damage: 'Strength of the Moon',
            attackSpeed: 'Slippers of Agility',
            range: 'Goblin Night Scope',
        },
    }),
    huntresses: defineSquadUnit({
        unit: { name: 'Huntresses', model: 'panther_rider', formationLine: 'back', troopsPerPick: 2 },
        body: { hp: 240, armorType: 'medium', armor: 1, radius: 0.45 },
        weapon: { attack: 'ranged', id: 'glaive', range: 5, projectileSpeed: 12 },
        hit: { damageType: 'normal', damage: 15, attackCooldown: 1.3, bounceCount: 2, retargets: 'inFlight' },
        perkItemNames: {
            damage: 'Improved Strength of the Moon',
            attackSpeed: "Boots of Quel'Thalas",
            range: 'Sentinel',
        },
    }),
    griffins: defineSquadUnit({
        unit: {
            name: 'Griffin Riders',
            model: 'griffin_rider',
            modelScale: 1.15,
            formationLine: 'back',
            troopsPerPick: 1,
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
    }),
    giants: defineSquadUnit({
        unit: {
            name: 'Rock Giants',
            model: 'rock_giant',
            formationLine: 'rear',
            troopsPerPick: 1,
            perkPower: 0.65,
        },
        reinforcement: { maxTroops: 1, canMultiply: false, offerWeight: 0.525 },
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
            splashRadius: 'Earthquake',
        },
    }),
};

export const SQUAD_UNITS: { [Key in SquadUnitId]: SquadUnitDefinition } = squadUnits;
export const SQUAD_UNIT_IDS = Object.keys(squadUnits) as SquadUnitId[];

export const STARTING_SQUAD: StartingSquad = { archers: SQUAD_UNITS.archers.troopsPerPick };

function defineSquadUnit({ unit, reinforcement, perkItemNames, ...combat }: SquadUnitInput): SquadUnitDefinition {
    const perks = Object.keys(perkItemNames) as UnitPerk[];
    const reinforcementRules: ReinforcementRules = {
        maxTroops: Infinity,
        canMultiply: true,
        offerWeight: 1,
        ...reinforcement,
    };

    return {
        modelScale: 1,
        perkPower: 1,
        ...unit,
        reinforcement: reinforcementRules,
        perkItemNames,
        perks,
        ...withCombatDefaults(combat),
    };
}
