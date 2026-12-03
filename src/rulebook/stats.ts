export type StatScale = 'percent' | 'flat';

export interface StatDefinition {
    label: string;
    scale: StatScale;
}

const stats = {
    damage: { label: 'damage', scale: 'percent' },
    attackSpeed: { label: 'attack speed', scale: 'percent' },
    hp: { label: 'health', scale: 'percent' },
    armor: { label: 'armor', scale: 'flat' },
    range: { label: 'range', scale: 'percent' },
    splash: { label: 'splash radius', scale: 'percent' },
    critChance: { label: 'crit chance', scale: 'percent' },
    armorPierce: { label: 'armor penetration', scale: 'flat' },
    xp: { label: 'XP gain', scale: 'percent' },
    lifesteal: { label: 'life steal', scale: 'percent' },
    regen: { label: 'health regen per second', scale: 'percent' },
    slow: { label: 'slow on hit', scale: 'percent' },
} satisfies { [key: string]: StatDefinition };

export type StatId = keyof typeof stats;
export const STATS: { [Key in StatId]: StatDefinition } = stats;

export function describeStat(stat: StatId, amount: number) {
    const { label, scale } = STATS[stat];
    const value = scale === 'percent' ? `${Math.round(amount * 1000) / 10}%` : String(Math.round(amount * 10) / 10);

    return `+${value} ${label}`;
}
