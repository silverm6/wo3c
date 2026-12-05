import { describe, expect, it } from 'vitest';
import {
    difficultyAt,
    DIFFICULTY_PER_MINUTE,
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
