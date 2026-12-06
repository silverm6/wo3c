import { ARMOR_REDUCTION_PER_POINT, DAMAGE_TABLE, type CombatStats } from '../rulebook/combat';

// Damage is first multiplied by how well the damage type does against the armor type (DAMAGE_TABLE). Then the target's
// armor, minus the attacker's armor pierce, reduces it, each point a little less than the one before: 5 armor takes off
// 23%, 10 armor 38%. If armor pierce pushes armor below zero, damage goes up instead: −5 armor adds 27%, and no amount
// doubles it.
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
