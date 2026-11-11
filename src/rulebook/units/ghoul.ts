import { enemy } from '@/rulebook/enemy';

export const ghoul = enemy({
    model: 'ghoul',
    threat: 1,
    xp: 1,
    attack: 'melee',
    stats: {
        hp: 22,
        armorType: 'light',
        damageType: 'normal',
        damage: 5,
        cooldown: 1,
        speed: 1.7,
        radius: 0.35,
    },
});
