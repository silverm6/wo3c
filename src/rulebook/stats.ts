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
    splash: { label: 'splash radius', format: 'percent' },
    critChance: { label: 'crit chance', format: 'percent' },
    armorPierce: { label: 'armor penetration', format: 'flat' },
    xp: { label: 'XP gain', format: 'percent' },
    lifesteal: { label: 'life steal', format: 'percent' },
    regen: { label: 'health regen per second', format: 'percent' },
    slow: { label: 'slow on hit', format: 'percent' },
    chain: { label: 'chance to arc lightning', format: 'percent' },
    thorns: { label: 'damage reflected onto melee attackers', format: 'percent' },
    burst: { label: 'of their health as a blast when enemies die', format: 'percent' },
    execute: { label: 'health threshold to execute enemies', format: 'percent' },
    multishot: { label: 'chance of an extra shot', format: 'percent' },
    gates: { label: 'bodies from gates', format: 'percent' },
    frenzy: { label: 'damage as a unit type loses health', format: 'percent' },
} satisfies { [key: string]: StatDefinition };

export type StatId = keyof typeof stats;
export const STATS: { [Key in StatId]: StatDefinition } = stats;

export function describeStat(stat: StatId, amount: number) {
    const { label, format } = STATS[stat];
    const formattedAmount =
        format === 'percent' ? `${Math.round(amount * 1000) / 10}%` : String(Math.round(amount * 10) / 10);

    return `+${formattedAmount} ${label}`;
}
