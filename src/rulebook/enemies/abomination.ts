import { enemy } from '@/rulebook/enemy';

export const abomination = enemy({
    model: 'flesh_golem',
    scale: 0.8,
    threat: 10,
    xp: 9,
    attack: 'melee',
    stats: {
        hp: 320,
        armorType: 'fortified',
        armor: 7,
        damageType: 'normal',
        damage: 20,
        cooldown: 1.8,
        swing: 1.2,
        speed: 0.8,
        radius: 0.6,
        splash: 1,
        splashRatio: 0.5,
    },
});
