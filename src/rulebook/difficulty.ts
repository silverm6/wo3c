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
export const ENEMY_HP_GROWTH_PER_MINUTE = 0.1;
export const ENEMY_DAMAGE_GROWTH_PER_MINUTE = 0.08;
export const FAST_ENEMY_GROWTH_AFTER_MINUTES = 5;
export const LATE_ENEMY_GROWTH_MULTIPLIER = 2;
export const BOSS_INTERVAL = 150;

// Rises steadily over the run. After the first 2 minutes it rises 30% faster.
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

// Enemies start at their listed HP and damage. HP then grows 10% and damage 8% per minute, compounding. After the first 5
// minutes both grow at twice that rate. Armor goes up by 1 every 3 full minutes.
export function enemyScaling(time: number) {
    const minutesPerArmor = 3;

    const minutes = time / 60;

    return {
        hp: compoundGrowth(minutes, ENEMY_HP_GROWTH_PER_MINUTE),
        damage: compoundGrowth(minutes, ENEMY_DAMAGE_GROWTH_PER_MINUTE),
        armor: Math.floor(minutes / minutesPerArmor),
    };
}

function compoundGrowth(minutes: number, growthPerMinute: number) {
    const earlyMinutes = Math.min(minutes, FAST_ENEMY_GROWTH_AFTER_MINUTES);
    const lateMinutes = Math.max(0, minutes - FAST_ENEMY_GROWTH_AFTER_MINUTES);
    const lateGrowthPerMinute = growthPerMinute * LATE_ENEMY_GROWTH_MULTIPLIER;

    return (1 + growthPerMinute) ** earlyMinutes * (1 + lateGrowthPerMinute) ** lateMinutes;
}
