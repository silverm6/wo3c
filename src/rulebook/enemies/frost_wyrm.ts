import { enemy } from '@/rulebook/enemy';

export const frostWyrm = enemy({
    model: 'bone_dragon',
    threat: 9,
    xp: 8,
    attack: 'ranged',
    stats: {
        hp: 200,
        armorType: 'heavy',
        armor: 2,
        damageType: 'magic',
        damage: 16,
        cooldown: 2.2,
        range: 4.5,
        projectileSpeed: 8,
        speed: 1.1,
        radius: 0.7,
        flying: true,
        splash: 1.2,
        splashRatio: 1,
    },
});
