import { resolveCombat, type AttackKind, type CombatStats, type UnitCombat, type WeaponId } from '@/rulebook/combat';
import type { ModelId } from '@/rulebook/models';

export interface EnemyDefinition {
    model: ModelId;
    scale: number;
    attack: AttackKind;
    weapon: WeaponId;
    stats: CombatStats;
    threat: number;
    xp: number;
    boss: boolean;
}

type EnemyInput = UnitCombat & {
    unit: Pick<EnemyDefinition, 'model' | 'threat' | 'xp'> & Partial<Pick<EnemyDefinition, 'scale' | 'boss'>>;
};

function enemy({ unit, ...combat }: EnemyInput): EnemyDefinition {
    return { scale: 1, boss: false, ...unit, ...resolveCombat(combat) };
}

const enemies = {
    ghoul: enemy({
        unit: { model: 'ghoul', threat: 1, xp: 1 },
        body: { hp: 22, armorType: 'light', radius: 0.35, speed: 1.7 },
        weapon: { attack: 'melee', id: 'claw' },
        hit: { damageType: 'normal', damage: 5, cooldown: 1 },
    }),
    peon: enemy({
        unit: { model: 'orc_warrior', scale: 0.75, threat: 1.1, xp: 1 },
        body: { hp: 34, armorType: 'medium', radius: 0.33, speed: 1.2 },
        weapon: { attack: 'melee', id: 'axe' },
        hit: { damageType: 'normal', damage: 4, cooldown: 1.3 },
    }),
    grunt: enemy({
        unit: { model: 'orc_warrior', threat: 3, xp: 3 },
        body: { hp: 70, armorType: 'medium', armor: 2, speed: 1.5 },
        weapon: { attack: 'melee', id: 'axe' },
        hit: { damageType: 'normal', damage: 9, cooldown: 1.2 },
    }),
    raider: enemy({
        unit: { model: 'wolf_raider', threat: 3, xp: 3 },
        body: { hp: 55, armorType: 'medium', armor: 1, radius: 0.5, speed: 2.8 },
        weapon: { attack: 'melee', id: 'blade' },
        hit: { damageType: 'normal', damage: 7, cooldown: 1 },
    }),
    tauren: enemy({
        unit: { model: 'bull_warrior', threat: 7, xp: 6 },
        body: { hp: 180, armorType: 'heavy', armor: 3, radius: 0.55, speed: 1.3 },
        weapon: { attack: 'melee', id: 'club' },
        hit: { damageType: 'normal', damage: 18, cooldown: 1.6, splash: 1, splashRatio: 0.5 },
    }),
    abomination: enemy({
        unit: { model: 'flesh_golem', scale: 0.8, threat: 10, xp: 9 },
        body: { hp: 320, armorType: 'fortified', armor: 7, radius: 0.6, speed: 1.1 },
        weapon: { attack: 'melee', id: 'axe' },
        hit: { damageType: 'normal', damage: 20, cooldown: 1.8, swing: 1.2, splash: 1, splashRatio: 0.5 },
    }),
    frost_wyrm: enemy({
        unit: { model: 'bone_dragon', threat: 9, xp: 8 },
        body: { hp: 200, armorType: 'heavy', armor: 2, radius: 0.7, speed: 1.5, flying: true },
        weapon: { attack: 'ranged', id: 'frost', range: 4.5, projectileSpeed: 8 },
        hit: { damageType: 'magic', damage: 16, cooldown: 2.2, splash: 1.2, splashRatio: 1 },
    }),
    gryphon: enemy({
        unit: { model: 'griffin_rider', scale: 1.15, threat: 4, xp: 4 },
        body: { hp: 90, armorType: 'medium', armor: 1, radius: 0.6, speed: 1.8, flying: true },
        weapon: { attack: 'ranged', id: 'hammer', range: 3, projectileSpeed: 10 },
        hit: { damageType: 'magic', damage: 10, cooldown: 1.4 },
    }),
    ranger: enemy({
        unit: { model: 'elf_archer', threat: 2.5, xp: 2 },
        body: { hp: 40, armorType: 'light', radius: 0.33, speed: 1.6 },
        weapon: { attack: 'ranged', id: 'arrow', range: 5, projectileSpeed: 14 },
        hit: { damageType: 'pierce', damage: 8, cooldown: 1.3 },
    }),
    pit_lord: enemy({
        unit: { model: 'pit_fiend', scale: 1.6, threat: 0, xp: 40, boss: true },
        body: { hp: 1400, armorType: 'heavy', armor: 3, radius: 1.2, speed: 0.6 },
        weapon: { attack: 'ranged', id: 'boulder', range: 4, projectileSpeed: 7 },
        hit: { damageType: 'siege', damage: 28, cooldown: 2.5, swing: 1.2, splash: 1.3, splashRatio: 1 },
    }),
    lich_king: enemy({
        unit: { model: 'death_king', scale: 1.5, threat: 0, xp: 40, boss: true },
        body: { hp: 1200, armorType: 'heavy', armor: 2, radius: 1, speed: 0.7 },
        weapon: { attack: 'ranged', id: 'frost', range: 4.5, projectileSpeed: 9 },
        hit: { damageType: 'magic', damage: 22, cooldown: 2, splash: 1.2, splashRatio: 1 },
    }),
    demon_lord: enemy({
        unit: { model: 'demon_lord', scale: 1.5, threat: 0, xp: 40, boss: true },
        body: { hp: 1800, armorType: 'heavy', armor: 3, radius: 1.1, speed: 0.8 },
        weapon: { attack: 'melee', id: 'axe', range: 0.8 },
        hit: { damageType: 'normal', damage: 40, cooldown: 1.6, swing: 1, splash: 1.2, splashRatio: 0.7 },
    }),
};

export type EnemyId = keyof typeof enemies;
export const ENEMIES: Record<EnemyId, EnemyDefinition> = enemies;
