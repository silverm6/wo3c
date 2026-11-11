import { squadUnit } from '@/rulebook/squad_unit';

export const taurens = squadUnit({
    name: 'Taurens',
    model: 'bull_warrior',
    line: 'front',
    perPick: 1,
    attack: 'melee',
    stats: {
        hp: 260,
        armorType: 'medium',
        armor: 2,
        damageType: 'normal',
        damage: 30,
        cooldown: 1.8,
        radius: 0.55,
        range: 0.7,
        splash: 1.3,
        splashRatio: 0.6,
    },
    perks: ['damage', 'attackSpeed', 'hp', 'splash', 'reinforce'],
});
