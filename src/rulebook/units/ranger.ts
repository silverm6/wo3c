import { enemy } from '@/rulebook/enemy';

export const ranger = enemy({
    model: 'elf_archer',
    threat: 2.5,
    xp: 2,
    attack: 'ranged',
    stats: {
        hp: 40,
        armorType: 'light',
        damageType: 'pierce',
        damage: 8,
        cooldown: 1.3,
        range: 5,
        projectileSpeed: 14,
        speed: 1.1,
        radius: 0.33,
    },
});
