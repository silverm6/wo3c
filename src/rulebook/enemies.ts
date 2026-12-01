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
    murloc: enemy({
        unit: { model: 'murloc', scale: 0.9, threat: 0.8, xp: 1 },
        body: { hp: 18, armorType: 'light', radius: 0.3, speed: 1.9 },
        weapon: { attack: 'melee', id: 'claw' },
        hit: { damageType: 'normal', damage: 4, cooldown: 1 },
    }),
    skeleton: enemy({
        unit: { model: 'skeleton', threat: 1, xp: 1 },
        body: { hp: 28, armorType: 'medium', radius: 0.33, speed: 1.4 },
        weapon: { attack: 'melee', id: 'blade' },
        hit: { damageType: 'normal', damage: 5, cooldown: 1.1 },
    }),
    gnoll: enemy({
        unit: { model: 'gnoll', scale: 0.95, threat: 1.2, xp: 1 },
        body: { hp: 32, armorType: 'medium', radius: 0.33, speed: 1.5 },
        weapon: { attack: 'melee', id: 'club' },
        hit: { damageType: 'normal', damage: 6, cooldown: 1.2 },
    }),
    skeleton_archer: enemy({
        unit: { model: 'skeleton_archer', threat: 2, xp: 2 },
        body: { hp: 30, armorType: 'light', radius: 0.33, speed: 1.4 },
        weapon: { attack: 'ranged', id: 'arrow', range: 4.5, projectileSpeed: 13 },
        hit: { damageType: 'pierce', damage: 6, cooldown: 1.4 },
    }),
    spider: enemy({
        unit: { model: 'spider', scale: 0.8, threat: 2, xp: 2 },
        body: { hp: 40, armorType: 'light', radius: 0.45, speed: 2.4 },
        weapon: { attack: 'melee', id: 'claw' },
        hit: { damageType: 'normal', damage: 5, cooldown: 0.8 },
    }),
    headhunter: enemy({
        unit: { model: 'troll_headhunter', threat: 2.5, xp: 2 },
        body: { hp: 45, armorType: 'medium', radius: 0.35, speed: 1.5 },
        weapon: { attack: 'ranged', id: 'arrow', range: 5, projectileSpeed: 12 },
        hit: { damageType: 'pierce', damage: 9, cooldown: 1.4 },
    }),
    felhound: enemy({
        unit: { model: 'felhound', scale: 0.85, threat: 3, xp: 3 },
        body: { hp: 60, armorType: 'medium', armor: 1, radius: 0.45, speed: 2.6 },
        weapon: { attack: 'melee', id: 'claw' },
        hit: { damageType: 'normal', damage: 7, cooldown: 1.1 },
    }),
    satyr: enemy({
        unit: { model: 'satyr', threat: 3, xp: 3 },
        body: { hp: 65, armorType: 'medium', armor: 1, radius: 0.35, speed: 1.7 },
        weapon: { attack: 'melee', id: 'blade' },
        hit: { damageType: 'normal', damage: 8, cooldown: 1.1 },
    }),
    centaur: enemy({
        unit: { model: 'centaur', threat: 3.5, xp: 3 },
        body: { hp: 80, armorType: 'medium', armor: 1, radius: 0.45, speed: 2.2 },
        weapon: { attack: 'melee', id: 'axe' },
        hit: { damageType: 'normal', damage: 9, cooldown: 1.2 },
    }),
    crypt_fiend: enemy({
        unit: { model: 'crypt_fiend', scale: 0.85, threat: 4, xp: 4 },
        body: { hp: 95, armorType: 'medium', armor: 1, radius: 0.5, speed: 1.4 },
        weapon: { attack: 'ranged', id: 'arrow', range: 4, projectileSpeed: 11 },
        hit: { damageType: 'pierce', damage: 11, cooldown: 1.6 },
    }),
    gargoyle: enemy({
        unit: { model: 'gargoyle', scale: 0.9, threat: 4, xp: 4 },
        body: { hp: 80, armorType: 'heavy', armor: 2, radius: 0.45, speed: 2, flying: true },
        weapon: { attack: 'ranged', id: 'frost', range: 3, projectileSpeed: 10 },
        hit: { damageType: 'magic', damage: 9, cooldown: 1.3 },
    }),
    wyvern_rider: enemy({
        unit: { model: 'wyvern_rider', scale: 0.9, threat: 5, xp: 5 },
        body: { hp: 110, armorType: 'medium', armor: 1, radius: 0.6, speed: 1.7, flying: true },
        weapon: { attack: 'ranged', id: 'arrow', range: 4.5, projectileSpeed: 12 },
        hit: { damageType: 'pierce', damage: 13, cooldown: 1.6 },
    }),
    ogre: enemy({
        unit: { model: 'ogre', threat: 6, xp: 5 },
        body: { hp: 170, armorType: 'heavy', armor: 2, radius: 0.5, speed: 1.2 },
        weapon: { attack: 'melee', id: 'club' },
        hit: { damageType: 'normal', damage: 16, cooldown: 1.6 },
    }),
    myrmidon: enemy({
        unit: { model: 'naga_myrmidon', scale: 0.9, threat: 7, xp: 6 },
        body: { hp: 190, armorType: 'heavy', armor: 3, radius: 0.6, speed: 1.4 },
        weapon: { attack: 'melee', id: 'blade' },
        hit: { damageType: 'normal', damage: 17, cooldown: 1.4 },
    }),
    kodo: enemy({
        unit: { model: 'kodo_beast', scale: 0.85, threat: 9, xp: 8 },
        body: { hp: 260, armorType: 'heavy', armor: 2, radius: 0.7, speed: 1.3 },
        weapon: { attack: 'melee', id: 'club', range: 0.7 },
        hit: { damageType: 'normal', damage: 22, cooldown: 1.8, splash: 1.1, splashRatio: 0.5 },
    }),
    rock_golem: enemy({
        unit: { model: 'rock_golem', scale: 0.75, threat: 9, xp: 8 },
        body: { hp: 300, armorType: 'fortified', armor: 4, radius: 0.75, speed: 0.9 },
        weapon: { attack: 'melee', id: 'club', range: 0.7 },
        hit: { damageType: 'siege', damage: 20, cooldown: 1.9, splash: 1, splashRatio: 0.5 },
    }),
    infernal: enemy({
        unit: { model: 'infernal', scale: 0.7, threat: 11, xp: 10 },
        body: { hp: 330, armorType: 'fortified', armor: 5, radius: 0.75, speed: 1 },
        weapon: { attack: 'melee', id: 'club', range: 0.7 },
        hit: { damageType: 'siege', damage: 24, cooldown: 2, splash: 1.2, splashRatio: 0.6 },
    }),
    doom_guard: enemy({
        unit: { model: 'doom_guard', scale: 0.75, threat: 13, xp: 12 },
        body: { hp: 380, armorType: 'heavy', armor: 4, radius: 0.75, speed: 1.4 },
        weapon: { attack: 'melee', id: 'blade', range: 0.7 },
        hit: { damageType: 'normal', damage: 28, cooldown: 1.5, splash: 0.9, splashRatio: 0.5 },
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
