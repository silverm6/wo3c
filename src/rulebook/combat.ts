export type DamageType = 'normal' | 'pierce' | 'siege' | 'magic';
export type ArmorType = 'light' | 'medium' | 'heavy' | 'fortified';

export const DAMAGE_TABLE: Record<DamageType, Record<ArmorType, number>> = {
  normal: { light: 1, medium: 1.5, heavy: 1, fortified: 0.7 },
  pierce: { light: 2, medium: 0.75, heavy: 1, fortified: 0.35 },
  siege: { light: 1, medium: 0.5, heavy: 1, fortified: 1.5 },
  magic: { light: 1.25, medium: 0.75, heavy: 2, fortified: 0.35 },
};

export const MIN_DAMAGE_RATIO = 0.1;
export const CRIT_MULTIPLIER = 2;

export interface CombatStats {
  hp: number;
  armorType: ArmorType;
  armor: number;
  damageType: DamageType;
  damage: number;
  cooldown: number;
  range: number;
  radius: number;
  speed: number;
  flying: boolean;
  hitsAir: boolean;
  projectileSpeed: number;
  splash: number;
  splashRatio: number;
  passThrough: number;
  bounces: number;
  critChance: number;
  armorPierce: number;
}

type StatsInput = Pick<CombatStats, 'hp' | 'armorType' | 'damageType' | 'damage' | 'cooldown'> & Partial<CombatStats>;

const MELEE_REACH = 0.5;

const DEFAULTS = {
  armor: 0,
  range: MELEE_REACH,
  radius: 0.4,
  speed: 1,
  flying: false,
  hitsAir: false,
  projectileSpeed: 0,
  splash: 0,
  splashRatio: 0,
  passThrough: 0,
  bounces: 0,
  critChance: 0,
  armorPierce: 0,
};

export type AttackKind = 'melee' | 'ranged';

export type UnitCombat =
  | { attack: 'melee'; stats: StatsInput }
  | { attack: 'ranged'; stats: StatsInput & Pick<CombatStats, 'range' | 'projectileSpeed'> };

export function resolveStats({ attack, stats }: UnitCombat): CombatStats {
  return { ...DEFAULTS, hitsAir: attack === 'ranged', ...stats };
}
