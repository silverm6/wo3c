import { enemy } from '@/rulebook/enemy';

export const gryphon = enemy({
    model: 'griffin_rider',
    scale: 1.15,
    threat: 4,
    xp: 4,
    attack: 'ranged',
    stats: {
        hp: 90,
        armorType: 'medium',
        armor: 1,
        damageType: 'magic',
        damage: 10,
        cooldown: 1.4,
        range: 3,
        projectileSpeed: 10,
        speed: 1.8,
        radius: 0.6,
        flying: true,
    },
});
