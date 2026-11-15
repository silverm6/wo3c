import { squadUnit } from '@/rulebook/squad_unit';

export const griffins = squadUnit({
    name: 'Griffin Riders',
    model: 'griffin_rider',
    scale: 1.15,
    line: 'back',
    perPick: 1,
    attack: 'ranged',
    stats: {
        hp: 130,
        armorType: 'heavy',
        armor: 1,
        damageType: 'magic',
        damage: 30,
        cooldown: 1.6,
        swing: 1,
        range: 5,
        projectileSpeed: 12,
        radius: 0.6,
        flying: true,
    },
    perks: ['damage', 'attackSpeed', 'range', 'hp'],
});
