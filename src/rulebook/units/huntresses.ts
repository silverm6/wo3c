import { squadUnit } from '@/rulebook/squad_unit';

export const huntresses = squadUnit({
    name: 'Huntresses',
    model: 'panther_rider',
    line: 'back',
    perPick: 2,
    attack: 'ranged',
    stats: {
        hp: 80,
        armorType: 'medium',
        armor: 1,
        damageType: 'normal',
        damage: 15,
        cooldown: 1.3,
        range: 5,
        projectileSpeed: 12,
        radius: 0.45,
        bounces: 2,
    },
    perks: ['damage', 'attackSpeed', 'bounces', 'reinforce'],
});
