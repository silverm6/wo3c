import type { EnemyId } from '@/rulebook/enemies';

export interface ThemeEntry {
    enemy: EnemyId;
    weight: number;
    pack: [min: number, max: number];
}

export interface WaveTheme {
    name: string;
    entries: ThemeEntry[];
}

export const OPENING_THEME: WaveTheme = {
    name: 'Warband',
    entries: [
        { enemy: 'ghoul', weight: 3, pack: [2, 4] },
        { enemy: 'grunt', weight: 3, pack: [1, 3] },
        { enemy: 'raider', weight: 1, pack: [1, 2] },
        { enemy: 'ranger', weight: 1, pack: [1, 3] },
    ],
};

export const THEMES: WaveTheme[] = [
    OPENING_THEME,
    {
        name: 'Swarm',
        entries: [
            { enemy: 'ghoul', weight: 8, pack: [8, 14] },
            { enemy: 'grunt', weight: 1, pack: [1, 2] },
        ],
    },
    {
        name: 'Armored',
        entries: [
            { enemy: 'abomination', weight: 3, pack: [1, 2] },
            { enemy: 'tauren', weight: 3, pack: [1, 2] },
            { enemy: 'grunt', weight: 2, pack: [2, 3] },
        ],
    },
    {
        name: 'Runners',
        entries: [
            { enemy: 'raider', weight: 6, pack: [3, 5] },
            { enemy: 'ghoul', weight: 2, pack: [3, 5] },
        ],
    },
    {
        name: 'Air',
        entries: [
            { enemy: 'frost_wyrm', weight: 2, pack: [1, 1] },
            { enemy: 'gryphon', weight: 4, pack: [2, 3] },
            { enemy: 'ghoul', weight: 1, pack: [3, 5] },
        ],
    },
    {
        name: 'Ranged',
        entries: [
            { enemy: 'ranger', weight: 6, pack: [3, 5] },
            { enemy: 'grunt', weight: 2, pack: [1, 2] },
        ],
    },
];

export const OPENING_WAVES = 2;
export const WAVE_DURATION = 30;
export const SPAWN_WINDOW = 0.85;
export const BOSS_EVERY = 5;
export const BOSSES: EnemyId[] = ['pit_lord', 'lich_king', 'demon_lord'];

export function waveBudget(wave: number) {
    return 18 * (1 + 0.22 * (wave - 1));
}

export function enemyScaling(wave: number) {
    const wavesCleared = wave - 1;
    return { hp: 1.07 ** wavesCleared, damage: 1.04 ** wavesCleared, armor: Math.floor(wavesCleared / 4) };
}
