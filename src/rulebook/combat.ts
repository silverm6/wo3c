export type DamageType = 'normal' | 'pierce' | 'siege' | 'magic';
export type ArmorType = 'light' | 'medium' | 'heavy' | 'fortified';

export const DAMAGE_TABLE: { [Damage in DamageType]: { [Armor in ArmorType]: number } } = {
    normal: { light: 1, medium: 1.5, heavy: 1, fortified: 0.7 },
    pierce: { light: 2, medium: 0.75, heavy: 1, fortified: 0.35 },
    siege: { light: 1, medium: 0.5, heavy: 1, fortified: 1.5 },
    magic: { light: 1.25, medium: 0.75, heavy: 2, fortified: 0.35 },
};

export const ARMOR_REDUCTION_PER_POINT = 0.06;
export const CRIT_MULTIPLIER = 2;
export const STRIKE_SWING_FRACTION = 0.45;
export const MAX_ATTACK_SPEED_BONUS = 1.5;
export const MAX_PROJECTILE_BLOCK = 0.8;

export interface CombatStats {
    hp: number;
    armorType: ArmorType;
    armor: number;
    damageType: DamageType;
    damage: number;
    cooldown: number;
    swing: number;
    range: number;
    radius: number;
    speed: number;
    flying: boolean;
    projectileSpeed: number;
    splash: number;
    splashRatio: number;
    passThrough: number;
    bounces: number;
    critChance: number;
    armorPierce: number;
    lifesteal: number;
    slowOnHit: number;
    regen: number;
    defend: number;
}

const MELEE_REACH = 0.5;

const DEFAULTS = {
    armor: 0,
    swing: 0.8,
    range: MELEE_REACH,
    radius: 0.4,
    speed: 1,
    flying: false,
    projectileSpeed: 0,
    splash: 0,
    splashRatio: 0,
    passThrough: 0,
    bounces: 0,
    critChance: 0,
    armorPierce: 0,
    lifesteal: 0,
    slowOnHit: 0,
    regen: 0,
    defend: 0,
};

export type AttackKind = 'melee' | 'ranged';
export type WeaponId = 'blade' | 'axe' | 'club' | 'claw' | 'arrow' | 'glaive' | 'hammer' | 'boulder' | 'frost';

export interface UnitCombat {
    body: Pick<CombatStats, 'hp' | 'armorType'> & Partial<CombatStats>;
    weapon:
        | { attack: 'melee'; id: WeaponId; range?: number }
        | { attack: 'ranged'; id: WeaponId; range: number; projectileSpeed: number };
    hit: Pick<CombatStats, 'damageType' | 'damage' | 'cooldown'> & Partial<CombatStats>;
}

export function attackRate(bonus: number) {
    return 1 + (bonus * MAX_ATTACK_SPEED_BONUS) / (bonus + MAX_ATTACK_SPEED_BONUS);
}

export function swingTime(stats: CombatStats) {
    return Math.min(stats.swing, stats.cooldown);
}

export function resolveCombat({ body, weapon: { attack, id, ...reach }, hit }: UnitCombat) {
    const stats: CombatStats = { ...DEFAULTS, ...body, ...hit, ...reach };

    return { attack, weapon: id, stats };
}
