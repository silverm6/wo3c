import { squadUnit } from '@/rulebook/squad_unit';

export const archers = squadUnit({
    name: 'Archers',
    model: 'elf_archer',
    line: 'back',
    perPick: 3,
    attack: 'ranged',
    stats: {
        hp: 45,
        armorType: 'light',
        damageType: 'pierce',
        damage: 13,
        cooldown: 1,
        range: 7,
        projectileSpeed: 16,
        radius: 0.33,
    },
    perks: ['damage', 'attackSpeed', 'range', 'reinforce'],
});
