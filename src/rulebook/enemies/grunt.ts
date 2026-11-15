import { enemy } from '@/rulebook/enemy';

export const grunt = enemy({
    model: 'orc_warrior',
    threat: 3,
    xp: 3,
    attack: 'melee',
    stats: {
        hp: 70,
        armorType: 'medium',
        armor: 2,
        damageType: 'normal',
        damage: 9,
        cooldown: 1.2,
        speed: 1.2,
        radius: 0.4,
    },
});
