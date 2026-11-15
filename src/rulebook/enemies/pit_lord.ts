import { enemy } from '@/rulebook/enemy';

export const pitLord = enemy({
    model: 'pit_fiend',
    scale: 1.6,
    threat: 0,
    xp: 40,
    leakCost: 2,
    boss: true,
    attack: 'ranged',
    stats: {
        hp: 2600,
        armorType: 'fortified',
        armor: 5,
        damageType: 'siege',
        damage: 40,
        cooldown: 2.5,
        swing: 1.2,
        range: 4,
        projectileSpeed: 7,
        speed: 0.6,
        radius: 1.2,
        splash: 2,
        splashRatio: 1,
    },
});
