export const START_THREAT = 6;
export const OPENING_DURATION = 75;
export const OPENING_PACK = { min: 4, max: 8 };
export const OPENING_THREAT_PER_SECOND = 1.2;
export const OPENING_DAMAGE = 0.4;
export const PACK_THREAT = { min: 2, max: 8 };
export const BOSS_INTERVAL = 150;

export function difficulty(time: number) {
    return 0.3 + 0.5 * (time / 60);
}

export function threatPerSecond(time: number) {
    return time < OPENING_DURATION ? OPENING_THREAT_PER_SECOND : difficulty(time);
}

export function enemyScaling(time: number) {
    const minutes = Math.max(0, time - OPENING_DURATION) / 60;
    const eased = time < OPENING_DURATION ? OPENING_DAMAGE : 1;
    return { hp: 1.14 ** minutes, damage: eased * 1.08 ** minutes, armor: Math.floor(minutes / 2) };
}
