import { enemy } from '@/rulebook/enemy';

export const raider = enemy({
    model: 'wolf_raider',
    threat: 3,
    xp: 3,
    attack: 'melee',
    stats: {
        hp: 55,
        armorType: 'medium',
        armor: 1,
        damageType: 'normal',
        damage: 7,
        cooldown: 1,
        speed: 2.8,
        radius: 0.5,
    },
});
