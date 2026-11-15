import { enemy } from '@/rulebook/enemy';

export const lichKing = enemy({
    model: 'death_king',
    scale: 1.5,
    threat: 0,
    xp: 40,
    leakCost: 2,
    boss: true,
    attack: 'ranged',
    stats: {
        hp: 2200,
        armorType: 'heavy',
        armor: 4,
        damageType: 'magic',
        damage: 30,
        cooldown: 2,
        range: 4.5,
        projectileSpeed: 9,
        speed: 0.7,
        radius: 1,
        splash: 1.8,
        splashRatio: 1,
    },
});
