import { withCombatDefaults, type AttackKind, type CombatStats, type UnitCombat, type WeaponId } from './combat';
import type { ModelId } from './models';

export interface EnemyDefinition {
    model: ModelId;
    modelScale: number;
    attack: AttackKind;
    weapon: WeaponId;
    stats: CombatStats;
    threat: number;
    xp: number;
    isBoss: boolean;
}

export type EnemyId = keyof typeof enemies;

type EnemyInput = UnitCombat & {
    unit: Pick<EnemyDefinition, 'model' | 'threat' | 'xp'> & Partial<Pick<EnemyDefinition, 'modelScale' | 'isBoss'>>;
};

const enemies = {
    ghoul: defineEnemy({
        unit: { model: 'ghoul', threat: 1, xp: 1 },
        body: { hp: 10, armorType: 'light', radius: 0.35, moveSpeed: 1.7 },
        weapon: { attack: 'melee', id: 'claw' },
        hit: { damageType: 'normal', damage: 3.5, attackCooldown: 1 },
    }),
    peon: defineEnemy({
        unit: { model: 'orc_warrior', modelScale: 0.75, threat: 1.1, xp: 1 },
        body: { hp: 15, armorType: 'medium', radius: 0.33, moveSpeed: 1.2 },
        weapon: { attack: 'melee', id: 'axe' },
        hit: { damageType: 'normal', damage: 2.8, attackCooldown: 1.3 },
    }),
    grunt: defineEnemy({
        unit: { model: 'orc_warrior', threat: 3, xp: 3 },
        body: { hp: 32, armorType: 'medium', armor: 2, moveSpeed: 1.5 },
        weapon: { attack: 'melee', id: 'axe' },
        hit: { damageType: 'normal', damage: 6.3, attackCooldown: 1.2 },
    }),
    raider: defineEnemy({
        unit: { model: 'wolf_raider', threat: 3, xp: 3 },
        body: { hp: 25, armorType: 'medium', armor: 1, radius: 0.5, moveSpeed: 2.8 },
        weapon: { attack: 'melee', id: 'blade' },
        hit: { damageType: 'normal', damage: 4.9, attackCooldown: 1 },
    }),
    tauren: defineEnemy({
        unit: { model: 'bull_warrior', threat: 7, xp: 6 },
        body: { hp: 81, armorType: 'heavy', armor: 3, radius: 0.55, moveSpeed: 1.3 },
        weapon: { attack: 'melee', id: 'club' },
        hit: { damageType: 'normal', damage: 12.6, attackCooldown: 1.6, splashRadius: 1, splashDamageRatio: 0.5 },
    }),
    abomination: defineEnemy({
        unit: { model: 'flesh_golem', modelScale: 0.8, threat: 10, xp: 9 },
        body: { hp: 144, armorType: 'fortified', armor: 7, radius: 0.6, moveSpeed: 1.1 },
        weapon: { attack: 'melee', id: 'axe' },
        hit: {
            damageType: 'normal',
            damage: 14,
            attackCooldown: 1.8,
            swingTime: 1.2,
            splashRadius: 1,
            splashDamageRatio: 0.5,
        },
    }),
    frost_wyrm: defineEnemy({
        unit: { model: 'bone_dragon', threat: 9, xp: 8 },
        body: { hp: 90, armorType: 'heavy', armor: 2, radius: 0.7, moveSpeed: 1.5, flying: true },
        weapon: { attack: 'ranged', id: 'frost', range: 4.5, projectileSpeed: 8 },
        hit: { damageType: 'magic', damage: 11.2, attackCooldown: 2.2, splashRadius: 1.2, splashDamageRatio: 1 },
    }),
    gryphon: defineEnemy({
        unit: { model: 'griffin_rider', modelScale: 1.15, threat: 4, xp: 4 },
        body: { hp: 41, armorType: 'medium', armor: 1, radius: 0.6, moveSpeed: 1.8, flying: true },
        weapon: { attack: 'ranged', id: 'hammer', range: 3, projectileSpeed: 10 },
        hit: { damageType: 'magic', damage: 7, attackCooldown: 1.4 },
    }),
    ranger: defineEnemy({
        unit: { model: 'elf_archer', threat: 2.5, xp: 2 },
        body: { hp: 18, armorType: 'light', radius: 0.33, moveSpeed: 1.6 },
        weapon: { attack: 'ranged', id: 'arrow', range: 5, projectileSpeed: 14 },
        hit: { damageType: 'pierce', damage: 5.6, attackCooldown: 1.3 },
    }),
    murloc: defineEnemy({
        unit: { model: 'murloc', modelScale: 0.9, threat: 0.8, xp: 1 },
        body: { hp: 8, armorType: 'light', radius: 0.3, moveSpeed: 1.9 },
        weapon: { attack: 'melee', id: 'claw' },
        hit: { damageType: 'normal', damage: 2.8, attackCooldown: 1 },
    }),
    skeleton: defineEnemy({
        unit: { model: 'skeleton', threat: 1, xp: 1 },
        body: { hp: 13, armorType: 'medium', radius: 0.33, moveSpeed: 1.4 },
        weapon: { attack: 'melee', id: 'blade' },
        hit: { damageType: 'normal', damage: 3.5, attackCooldown: 1.1 },
    }),
    gnoll: defineEnemy({
        unit: { model: 'gnoll', modelScale: 0.95, threat: 1.2, xp: 1 },
        body: { hp: 14, armorType: 'medium', radius: 0.33, moveSpeed: 1.5 },
        weapon: { attack: 'melee', id: 'club' },
        hit: { damageType: 'normal', damage: 4.2, attackCooldown: 1.2 },
    }),
    skeleton_archer: defineEnemy({
        unit: { model: 'skeleton_archer', threat: 2, xp: 2 },
        body: { hp: 14, armorType: 'light', radius: 0.33, moveSpeed: 1.4 },
        weapon: { attack: 'ranged', id: 'arrow', range: 4.5, projectileSpeed: 13 },
        hit: { damageType: 'pierce', damage: 4.2, attackCooldown: 1.4 },
    }),
    spider: defineEnemy({
        unit: { model: 'spider', modelScale: 0.8, threat: 2, xp: 2 },
        body: { hp: 18, armorType: 'light', radius: 0.45, moveSpeed: 2.4 },
        weapon: { attack: 'melee', id: 'claw' },
        hit: { damageType: 'normal', damage: 3.5, attackCooldown: 0.8 },
    }),
    headhunter: defineEnemy({
        unit: { model: 'troll_headhunter', threat: 2.5, xp: 2 },
        body: { hp: 20, armorType: 'medium', radius: 0.35, moveSpeed: 1.5 },
        weapon: { attack: 'ranged', id: 'arrow', range: 5, projectileSpeed: 12 },
        hit: { damageType: 'pierce', damage: 6.3, attackCooldown: 1.4 },
    }),
    felhound: defineEnemy({
        unit: { model: 'felhound', modelScale: 0.85, threat: 3, xp: 3 },
        body: { hp: 27, armorType: 'medium', armor: 1, radius: 0.45, moveSpeed: 2.6 },
        weapon: { attack: 'melee', id: 'claw' },
        hit: { damageType: 'normal', damage: 4.9, attackCooldown: 1.1 },
    }),
    satyr: defineEnemy({
        unit: { model: 'satyr', threat: 3, xp: 3 },
        body: { hp: 29, armorType: 'medium', armor: 1, radius: 0.35, moveSpeed: 1.7 },
        weapon: { attack: 'melee', id: 'blade' },
        hit: { damageType: 'normal', damage: 5.6, attackCooldown: 1.1 },
    }),
    centaur: defineEnemy({
        unit: { model: 'centaur', threat: 3.5, xp: 3 },
        body: { hp: 36, armorType: 'medium', armor: 1, radius: 0.45, moveSpeed: 2.2 },
        weapon: { attack: 'melee', id: 'axe' },
        hit: { damageType: 'normal', damage: 6.3, attackCooldown: 1.2 },
    }),
    crypt_fiend: defineEnemy({
        unit: { model: 'crypt_fiend', modelScale: 0.85, threat: 4, xp: 4 },
        body: { hp: 43, armorType: 'medium', armor: 1, radius: 0.5, moveSpeed: 1.4 },
        weapon: { attack: 'ranged', id: 'arrow', range: 4, projectileSpeed: 11 },
        hit: { damageType: 'pierce', damage: 7.7, attackCooldown: 1.6 },
    }),
    gargoyle: defineEnemy({
        unit: { model: 'gargoyle', modelScale: 0.9, threat: 4, xp: 4 },
        body: { hp: 36, armorType: 'heavy', armor: 2, radius: 0.45, moveSpeed: 2, flying: true },
        weapon: { attack: 'ranged', id: 'frost', range: 3, projectileSpeed: 10 },
        hit: { damageType: 'magic', damage: 6.3, attackCooldown: 1.3 },
    }),
    wyvern_rider: defineEnemy({
        unit: { model: 'wyvern_rider', modelScale: 0.9, threat: 5, xp: 5 },
        body: { hp: 50, armorType: 'medium', armor: 1, radius: 0.6, moveSpeed: 1.7, flying: true },
        weapon: { attack: 'ranged', id: 'arrow', range: 4.5, projectileSpeed: 12 },
        hit: { damageType: 'pierce', damage: 9.1, attackCooldown: 1.6 },
    }),
    ogre: defineEnemy({
        unit: { model: 'ogre', threat: 6, xp: 5 },
        body: { hp: 77, armorType: 'heavy', armor: 2, radius: 0.5, moveSpeed: 1.2 },
        weapon: { attack: 'melee', id: 'club' },
        hit: { damageType: 'normal', damage: 11.2, attackCooldown: 1.6 },
    }),
    myrmidon: defineEnemy({
        unit: { model: 'naga_myrmidon', modelScale: 0.9, threat: 7, xp: 6 },
        body: { hp: 86, armorType: 'heavy', armor: 3, radius: 0.6, moveSpeed: 1.4 },
        weapon: { attack: 'melee', id: 'blade' },
        hit: { damageType: 'normal', damage: 11.9, attackCooldown: 1.4 },
    }),
    kodo: defineEnemy({
        unit: { model: 'kodo_beast', modelScale: 0.85, threat: 9, xp: 8 },
        body: { hp: 117, armorType: 'heavy', armor: 2, radius: 0.7, moveSpeed: 1.3 },
        weapon: { attack: 'melee', id: 'club', range: 0.7 },
        hit: { damageType: 'normal', damage: 15.4, attackCooldown: 1.8, splashRadius: 1.1, splashDamageRatio: 0.5 },
    }),
    rock_golem: defineEnemy({
        unit: { model: 'rock_golem', modelScale: 0.75, threat: 9, xp: 8 },
        body: { hp: 135, armorType: 'fortified', armor: 4, radius: 0.75, moveSpeed: 0.9 },
        weapon: { attack: 'melee', id: 'club', range: 0.7 },
        hit: { damageType: 'siege', damage: 14, attackCooldown: 1.9, splashRadius: 1, splashDamageRatio: 0.5 },
    }),
    infernal: defineEnemy({
        unit: { model: 'infernal', modelScale: 0.7, threat: 11, xp: 10 },
        body: { hp: 149, armorType: 'fortified', armor: 5, radius: 0.75, moveSpeed: 1 },
        weapon: { attack: 'melee', id: 'club', range: 0.7 },
        hit: { damageType: 'siege', damage: 16.8, attackCooldown: 2, splashRadius: 1.2, splashDamageRatio: 0.6 },
    }),
    doom_guard: defineEnemy({
        unit: { model: 'doom_guard', modelScale: 0.75, threat: 13, xp: 12 },
        body: { hp: 171, armorType: 'heavy', armor: 4, radius: 0.75, moveSpeed: 1.4 },
        weapon: { attack: 'melee', id: 'blade', range: 0.7 },
        hit: { damageType: 'normal', damage: 19.6, attackCooldown: 1.5, splashRadius: 0.9, splashDamageRatio: 0.5 },
    }),
    pit_lord: defineEnemy({
        unit: { model: 'pit_fiend', modelScale: 1.6, threat: 0, xp: 40, isBoss: true },
        body: { hp: 1400, armorType: 'heavy', armor: 3, radius: 1.2, moveSpeed: 0.6 },
        weapon: { attack: 'ranged', id: 'boulder', range: 4, projectileSpeed: 7 },
        hit: {
            damageType: 'siege',
            damage: 30.8,
            attackCooldown: 2.5,
            swingTime: 1.2,
            splashRadius: 1.3,
            splashDamageRatio: 1,
        },
    }),
    lich_king: defineEnemy({
        unit: { model: 'death_king', modelScale: 1.5, threat: 0, xp: 40, isBoss: true },
        body: { hp: 1200, armorType: 'heavy', armor: 2, radius: 1, moveSpeed: 0.7 },
        weapon: { attack: 'ranged', id: 'frost', range: 4.5, projectileSpeed: 9 },
        hit: { damageType: 'magic', damage: 24.2, attackCooldown: 2, splashRadius: 1.2, splashDamageRatio: 1 },
    }),
    demon_lord: defineEnemy({
        unit: { model: 'demon_lord', modelScale: 1.5, threat: 0, xp: 40, isBoss: true },
        body: { hp: 1800, armorType: 'heavy', armor: 3, radius: 1.1, moveSpeed: 0.8 },
        weapon: { attack: 'melee', id: 'axe', range: 0.8 },
        hit: {
            damageType: 'normal',
            damage: 44,
            attackCooldown: 1.6,
            swingTime: 1,
            splashRadius: 1.2,
            splashDamageRatio: 0.7,
        },
    }),
};

export const ENEMIES: { [Key in EnemyId]: EnemyDefinition } = enemies;

function defineEnemy({ unit, ...combat }: EnemyInput): EnemyDefinition {
    return { modelScale: 1, isBoss: false, ...unit, ...withCombatDefaults(combat) };
}
