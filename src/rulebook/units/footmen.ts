import { squadUnit } from '@/rulebook/squad_unit';

export const footmen = squadUnit({
    name: 'Footmen',
    model: 'swordsman',
    line: 'front',
    perPick: 2,
    attack: 'melee',
    stats: {
        hp: 90,
        armorType: 'medium',
        armor: 2,
        damageType: 'normal',
        damage: 11,
        cooldown: 1,
        radius: 0.35,
    },
    perks: ['damage', 'attackSpeed', 'hp', 'armor', 'reinforce'],
});
