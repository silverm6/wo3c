import type { EnemyId } from './enemies';

export type EnemyScaling = ReturnType<typeof enemyScaling>;

export const PACK_THREAT_BUDGET = { min: 6, max: 11 };
export const PACK_SIZE = { min: 6, max: 40 };
export const PACK_SPACING = 7;
export const OPENING_DURATION = 60;
export const OPENING_ENEMIES: EnemyId[] = ['ghoul', 'peon'];
export const START_DIFFICULTY = 0.7;
export const DIFFICULTY_PER_MINUTE = 0.6;
export const RAMP_UP_AFTER_MINUTES = 2;
export const LATE_DIFFICULTY_MULTIPLIER = 1.3;
export const BOSS_INTERVAL = 150;

// Starts at 0.7 and rises 0.6 per minute. After the first 2 minutes it rises 1.3 times as fast (0.78 per minute).
export function difficultyAt(time: number) {
    const minutes = time / 60;
    const earlyMinutes = Math.min(minutes, RAMP_UP_AFTER_MINUTES);
    const lateMinutes = Math.max(0, minutes - RAMP_UP_AFTER_MINUTES);

    return START_DIFFICULTY + DIFFICULTY_PER_MINUTE * (earlyMinutes + LATE_DIFFICULTY_MULTIPLIER * lateMinutes);
}

export function packsPerWaveAt(time: number) {
    const doublePacksAt = 30;

    return time >= doublePacksAt ? 2 : 1;
}

// Enemies start at their listed HP and damage. HP then grows 10% and damage 8% per minute, compounding. Armor goes up by
// 1 every 3 full minutes.
export function enemyScaling(time: number) {
    const hpGrowthPerMinute = 1.1;
    const damageGrowthPerMinute = 1.08;
    const minutesPerArmor = 3;

    const minutes = time / 60;

    return {
        hp: hpGrowthPerMinute ** minutes,
        damage: damageGrowthPerMinute ** minutes,
        armor: Math.floor(minutes / minutesPerArmor),
    };
}
