import { describe, expect, it } from 'vitest';
import {
    difficultyAt,
    DIFFICULTY_PER_MINUTE,
    enemyScaling,
    LATE_DIFFICULTY_MULTIPLIER,
    RAMP_UP_AFTER_MINUTES,
    START_DIFFICULTY,
} from '../difficulty';

const RAMP_UP_AT = RAMP_UP_AFTER_MINUTES * 60;

describe('difficulty', () => {
    it('rises steadily, then faster once the ramp-up time has passed', () => {
        const atStart = difficultyAt(0);
        const atRampUp = difficultyAt(RAMP_UP_AT);
        const midway = difficultyAt(RAMP_UP_AT / 2);
        const minuteAfterMidway = difficultyAt(RAMP_UP_AT / 2 + 60);
        const minuteAfterRampUp = difficultyAt(RAMP_UP_AT + 60);

        expect(atStart).toBe(START_DIFFICULTY);
        expect(atRampUp).toBeCloseTo(START_DIFFICULTY + DIFFICULTY_PER_MINUTE * RAMP_UP_AFTER_MINUTES);
        expect(minuteAfterMidway - midway).toBeCloseTo(DIFFICULTY_PER_MINUTE);
        expect(minuteAfterRampUp - atRampUp).toBeCloseTo(DIFFICULTY_PER_MINUTE * LATE_DIFFICULTY_MULTIPLIER);
    });
});

describe('enemyScaling', () => {
    it('leaves enemies at their listed stats at the start', () => {
        const atStart = enemyScaling(0);

        expect(atStart).toEqual({ hp: 1, damage: 1, armor: 0 });
    });

    it('compounds hp by 10% and damage by 8% per minute for the first 5 minutes', () => {
        const atFiveMinutes = enemyScaling(5 * 60);

        expect(atFiveMinutes.hp).toBeCloseTo(1.1 ** 5);
        expect(atFiveMinutes.damage).toBeCloseTo(1.08 ** 5);
    });

    it('doubles the hp and damage growth rates after 5 minutes', () => {
        const atFiveMinutes = enemyScaling(5 * 60);
        const atSixMinutes = enemyScaling(6 * 60);
        const atTenMinutes = enemyScaling(10 * 60);

        expect(atSixMinutes.hp / atFiveMinutes.hp).toBeCloseTo(1.2);
        expect(atSixMinutes.damage / atFiveMinutes.damage).toBeCloseTo(1.16);
        expect(atTenMinutes.hp / atFiveMinutes.hp).toBeCloseTo(1.2 ** 5);
        expect(atTenMinutes.damage / atFiveMinutes.damage).toBeCloseTo(1.16 ** 5);
    });
});
