import { enemy } from '@/rulebook/enemy';

export const demonLord = enemy({
    model: 'demon_lord',
    scale: 1.5,
    threat: 0,
    xp: 40,
    leakCost: 2,
    boss: true,
    attack: 'melee',
    stats: {
        hp: 3400,
        armorType: 'heavy',
        armor: 6,
        damageType: 'normal',
        damage: 60,
        cooldown: 1.6,
        swing: 1,
        speed: 0.8,
        radius: 1.1,
        range: 0.8,
        splash: 1.6,
        splashRatio: 0.7,
    },
});
