import { enemy } from '@/rulebook/enemy';

export const tauren = enemy({
    model: 'bull_warrior',
    threat: 7,
    xp: 6,
    attack: 'melee',
    stats: {
        hp: 180,
        armorType: 'heavy',
        armor: 3,
        damageType: 'normal',
        damage: 18,
        cooldown: 1.6,
        speed: 1,
        radius: 0.55,
        splash: 1,
        splashRatio: 0.5,
    },
});
