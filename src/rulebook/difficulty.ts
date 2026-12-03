import type { EnemyId } from './enemies';

export const PACK_THREAT_BUDGET = { min: 6, max: 11 };
export const PACK_SIZE = { min: 6, max: 40 };
export const PACK_SPACING = 7;
export const OPENING_DURATION = 60;
export const OPENING_ENEMIES: EnemyId[] = ['ghoul', 'peon'];
export const DOUBLE_PACKS_AT = 30;
export const START_DIFFICULTY = 0.7;
export const DIFFICULTY_PER_MINUTE = 0.6;
export const RAMP_UP_AFTER_MINUTES = 2;
export const LATE_DIFFICULTY_MULTIPLIER = 1.3;
export const BOSS_INTERVAL = 150;
export const ENEMY_HP_SCALE = 0.45;
export const ENEMY_DAMAGE_SCALE = 0.7;
export const BOSS_HP_SCALE = 1;
export const BOSS_DAMAGE_SCALE = 1.1;
export const HP_GROWTH_PER_MINUTE = 1.1;
export const DAMAGE_GROWTH_PER_MINUTE = 1.08;
export const MINUTES_PER_ARMOR = 3;

export function difficultyAt(time: number) {
    const minutes = time / 60;
    const earlyMinutes = Math.min(minutes, RAMP_UP_AFTER_MINUTES);
    const lateMinutes = Math.max(0, minutes - RAMP_UP_AFTER_MINUTES);

    return START_DIFFICULTY + DIFFICULTY_PER_MINUTE * (earlyMinutes + LATE_DIFFICULTY_MULTIPLIER * lateMinutes);
}

export function packsPerWaveAt(time: number) {
    return time >= DOUBLE_PACKS_AT ? 2 : 1;
}

export function enemyScaling(time: number, boss = false) {
    const minutes = time / 60;

    return {
        hp: (boss ? BOSS_HP_SCALE : ENEMY_HP_SCALE) * HP_GROWTH_PER_MINUTE ** minutes,
        damage: (boss ? BOSS_DAMAGE_SCALE : ENEMY_DAMAGE_SCALE) * DAMAGE_GROWTH_PER_MINUTE ** minutes,
        armor: Math.floor(minutes / MINUTES_PER_ARMOR),
    };
}

export type EnemyScaling = ReturnType<typeof enemyScaling>;
