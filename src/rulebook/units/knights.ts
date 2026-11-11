import { squadUnit } from '@/rulebook/squad_unit';

export const knights = squadUnit({
    name: 'Knights',
    model: 'knight',
    line: 'front',
    perPick: 1,
    attack: 'melee',
    stats: {
        hp: 220,
        armorType: 'heavy',
        armor: 5,
        damageType: 'normal',
        damage: 24,
        cooldown: 1.4,
        radius: 0.45,
        splash: 0.9,
        splashRatio: 0.5,
    },
    perks: ['damage', 'attackSpeed', 'hp', 'armor', 'splash', 'reinforce'],
});
