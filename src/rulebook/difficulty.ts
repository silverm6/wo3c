export const START_THREAT = 6;
export const EASY_PACKS = 2;
export const EASY_PACK_SIZE = { min: 4, max: 8 };
export const EASY_PACK_THREAT_PER_SECOND = 1;
export const MAX_EMPTY_FIELD_TIME = 0.4;
export const EASY_PACK_DAMAGE = 0.4;
export const PACK_THREAT = { min: 2, max: 8 };
export const BOSS_INTERVAL = 150;

export function isEasyPack(packNumber: number) {
    return packNumber <= EASY_PACKS;
}

export function difficulty(time: number) {
    return 1 + 0.9 * (time / 60);
}

export function threatPerSecond(time: number, packNumber: number) {
    return isEasyPack(packNumber) ? EASY_PACK_THREAT_PER_SECOND : difficulty(time);
}

export function enemyScaling(time: number, packNumber: number) {
    const minutes = time / 60;
    const eased = isEasyPack(packNumber) ? EASY_PACK_DAMAGE : 1;

    return { hp: 1.14 ** minutes, damage: eased * 1.08 ** minutes, armor: Math.floor(minutes / 2) };
}

export type EnemyScaling = ReturnType<typeof enemyScaling>;
