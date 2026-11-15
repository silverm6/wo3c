import { squadUnit } from '@/rulebook/squad_unit';

export const giants = squadUnit({
    name: 'Rock Giants',
    model: 'rock_giant',
    line: 'back',
    perPick: 1,
    attack: 'ranged',
    stats: {
        hp: 420,
        armorType: 'fortified',
        armor: 4,
        damageType: 'siege',
        damage: 95,
        cooldown: 2.4,
        swing: 1,
        range: 6.5,
        projectileSpeed: 9,
        radius: 0.8,
        splash: 1.3,
        splashRatio: 1,
    },
    perks: ['damage', 'attackSpeed', 'splash', 'hp'],
});
