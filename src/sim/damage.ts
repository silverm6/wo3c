import { ARMOR_REDUCTION_PER_POINT, DAMAGE_TABLE, type CombatStats } from '../rulebook/combat';

export function damageAfterArmor(
    rawDamage: number,
    attacker: Pick<CombatStats, 'damageType' | 'armorPierce'>,
    defender: Pick<CombatStats, 'armorType' | 'armor'>,
) {
    const typedDamage = rawDamage * DAMAGE_TABLE[attacker.damageType][defender.armorType];
    const armor = defender.armor - attacker.armorPierce;
    const armorMultiplier =
        armor >= 0 ? 1 / (1 + ARMOR_REDUCTION_PER_POINT * armor) : 2 - (1 - ARMOR_REDUCTION_PER_POINT) ** -armor;

    return typedDamage * armorMultiplier;
}
