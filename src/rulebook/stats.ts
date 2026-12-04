import type { NumericStat } from './combat';

export type StatFormat = 'percent' | 'flat';

export interface StatDefinition {
    label: string;
    format: StatFormat;
}

const stats = {
    damage: { label: 'damage', format: 'percent' },
    attackSpeed: { label: 'attack speed', format: 'percent' },
    hp: { label: 'health', format: 'percent' },
    armor: { label: 'armor', format: 'flat' },
    range: { label: 'range', format: 'percent' },
    splashRadius: { label: 'splash radius', format: 'percent' },
    critChance: { label: 'crit chance', format: 'percent' },
    armorPierce: { label: 'armor penetration', format: 'flat' },
    xp: { label: 'XP gain', format: 'percent' },
    lifesteal: { label: 'life steal', format: 'percent' },
    regenRate: { label: 'health regen per second', format: 'percent' },
    slowOnHit: { label: 'slow on hit', format: 'percent' },
    chainChance: { label: 'chance to arc lightning', format: 'percent' },
    thorns: { label: 'damage reflected onto melee attackers', format: 'percent' },
    deathBurst: { label: 'of their health as a blast when enemies die', format: 'percent' },
    executeThreshold: { label: 'health threshold to execute enemies', format: 'percent' },
    multishotChance: { label: 'chance of an extra shot', format: 'percent' },
    gates: { label: 'bodies from gates', format: 'percent' },
    frenzy: { label: 'damage as a unit type loses health', format: 'percent' },
} satisfies { [key: string]: StatDefinition };

export type StatId = keyof typeof stats;
export const STATS: { [Key in StatId]: StatDefinition } = stats;

type UnitStatId = StatId & NumericStat;

export const SCALED_STATS = ['hp', 'damage', 'range', 'splashRadius'] as const satisfies readonly UnitStatId[];

export const ADDED_STATS = [
    'armor',
    'critChance',
    'armorPierce',
    'lifesteal',
    'slowOnHit',
    'regenRate',
    'chainChance',
    'thorns',
    'deathBurst',
    'executeThreshold',
    'multishotChance',
    'frenzy',
] as const satisfies readonly UnitStatId[];

export const STAT_CAPS: { [Key in NumericStat]?: number } = {
    chainChance: 1,
    multishotChance: 1,
    executeThreshold: 0.25,
    projectileBlock: 0.8,
};

export function describeStat(stat: StatId, amount: number) {
    const { label, format } = STATS[stat];
    const formattedAmount =
        format === 'percent' ? `${Math.round(amount * 1000) / 10}%` : String(Math.round(amount * 10) / 10);

    return `+${formattedAmount} ${label}`;
}
