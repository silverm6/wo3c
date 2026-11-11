import { DAMAGE_TABLE, MIN_DAMAGE_RATIO, type CombatStats } from '@/rulebook/combat';

export function damageAgainst(
    raw: number,
    attacker: Pick<CombatStats, 'damageType' | 'armorPierce'>,
    defender: Pick<CombatStats, 'armorType' | 'armor'>,
) {
    const scaled = raw * DAMAGE_TABLE[attacker.damageType][defender.armorType];
    const armor = Math.max(0, defender.armor - attacker.armorPierce);

    return Math.max(scaled * MIN_DAMAGE_RATIO, scaled - armor);
}
