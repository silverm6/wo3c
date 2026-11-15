export type StatScale = 'percent' | 'flat' | 'whole';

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
    bounces: { label: 'bounces', scale: 'whole' },
    critChance: { label: 'crit chance', scale: 'percent' },
    armorPierce: { label: 'armor penetration', scale: 'flat' },
    pickup: { label: 'pickup radius', scale: 'percent' },
    xp: { label: 'XP gain', scale: 'percent' },
    squadSpeed: { label: 'squad speed', scale: 'percent' },
    respawn: { label: 'faster respawn', scale: 'percent' },
} satisfies Record<string, StatDefinition>;

export type StatId = keyof typeof stats;
export const STATS: Record<StatId, StatDefinition> = stats;

export function scaleStat(stat: StatId, amount: number) {
    return STATS[stat].scale === 'whole' ? Math.max(1, Math.floor(amount)) : amount;
}

export function describeStat(stat: StatId, amount: number) {
    const { label, scale } = STATS[stat];
    const value = scale === 'percent' ? `${Math.round(amount * 100)}%` : String(Math.round(amount * 10) / 10);

    return `+${value} ${label}`;
}
