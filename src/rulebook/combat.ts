export interface CombatStats {
    hp: number;
    armorType: ArmorType;
    armor: number;
    damageType: DamageType;
    damage: number;
    attackCooldown: number;
    swingTime: number;
    range: number;
    radius: number;
    moveSpeed: number;
    flying: boolean;
    projectileSpeed: number;
    splashRadius: number;
    splashDamageRatio: number;
    pierceCount: number;
    bounceCount: number;
    seeksNewTarget: boolean;
    critChance: number;
    armorPierce: number;
    lifesteal: number;
    slowOnHit: number;
    regenRate: number;
    projectileBlock: number;
    chainChance: number;
    thorns: number;
    deathBurst: number;
    executeThreshold: number;
    multishotChance: number;
    frenzy: number;
}

export interface UnitCombat {
    body: Pick<CombatStats, 'hp' | 'armorType'> & Partial<CombatStats>;
    weapon:
        | { attack: 'melee'; id: WeaponId; range?: number }
        | { attack: 'ranged'; id: WeaponId; range: number; projectileSpeed: number };
    hit: Pick<CombatStats, 'damageType' | 'damage' | 'attackCooldown'> & Partial<CombatStats>;
}

export type NumericStat = {
    [Key in keyof CombatStats]: CombatStats[Key] extends number ? Key : never;
}[keyof CombatStats];

export type AttackKind = 'melee' | 'ranged';
export type WeaponId = 'blade' | 'axe' | 'club' | 'claw' | 'arrow' | 'glaive' | 'hammer' | 'boulder' | 'frost';

type DamageType = 'normal' | 'pierce' | 'siege' | 'magic';
type ArmorType = 'light' | 'medium' | 'heavy' | 'fortified';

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
export const SPLASH_LIFESTEAL_SHARE = 0.25;
export const CHAIN_DAMAGE_RATIO = 0.6;
export const CHAIN_RANGE = 2.5;
export const DEATH_BURST_RADIUS = 1.6;
export const MULTISHOT_RANGE = 3;

// Diminishing returns: each bit of extra attack speed adds less than the bit before. +50% attack speed makes a unit
// attack 1.375 times as often, +150% makes it 1.75 times, and no amount gets it to 2.5 times.
export function attackRateMultiplier(attackSpeedBonus: number) {
    return 1 + (attackSpeedBonus * MAX_ATTACK_SPEED_BONUS) / (attackSpeedBonus + MAX_ATTACK_SPEED_BONUS);
}

// The swing never takes longer than the cooldown between attacks. Attack speed shortens the cooldown but not the
// swing, so without this the next attack could start mid-swing: the animation would be cut off and the pending strike
// overwritten before it lands.
export function effectiveSwingTime(stats: CombatStats) {
    return Math.min(stats.swingTime, stats.attackCooldown);
}

export function withCombatDefaults({ body, weapon: { attack, id, ...weaponStats }, hit }: UnitCombat) {
    const defaultCombatStats = {
        armor: 0,
        swingTime: 0.8,
        range: 0.5,
        radius: 0.4,
        moveSpeed: 1,
        flying: false,
        projectileSpeed: 0,
        splashRadius: 0,
        splashDamageRatio: 0,
        pierceCount: 0,
        bounceCount: 0,
        seeksNewTarget: false,
        critChance: 0,
        armorPierce: 0,
        lifesteal: 0,
        slowOnHit: 0,
        regenRate: 0,
        projectileBlock: 0,
        chainChance: 0,
        thorns: 0,
        deathBurst: 0,
        executeThreshold: 0,
        multishotChance: 0,
        frenzy: 0,
    } satisfies Partial<CombatStats>;

    const stats: CombatStats = { ...defaultCombatStats, ...body, ...hit, ...weaponStats };

    return { attack, weapon: id, stats };
}
