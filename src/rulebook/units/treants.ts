import { squadUnit } from '@/rulebook/squad_unit';

export const treants = squadUnit({
    name: 'Treants',
    model: 'treant',
    line: 'front',
    perPick: 1,
    attack: 'melee',
    stats: {
        hp: 240,
        armorType: 'heavy',
        armor: 3,
        damageType: 'siege',
        damage: 34,
        cooldown: 1.7,
        radius: 0.55,
    },
    perks: ['damage', 'attackSpeed', 'hp', 'armor', 'reinforce'],
});
