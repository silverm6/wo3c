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
        expect(difficultyAt(0)).toBe(START_DIFFICULTY);
        expect(difficultyAt(RAMP_UP_AT)).toBeCloseTo(START_DIFFICULTY + DIFFICULTY_PER_MINUTE * RAMP_UP_AFTER_MINUTES);
        expect(difficultyAt(RAMP_UP_AT / 2 + 60) - difficultyAt(RAMP_UP_AT / 2)).toBeCloseTo(DIFFICULTY_PER_MINUTE);
        expect(difficultyAt(RAMP_UP_AT + 60) - difficultyAt(RAMP_UP_AT)).toBeCloseTo(
            DIFFICULTY_PER_MINUTE * LATE_DIFFICULTY_MULTIPLIER,
        );
    });
});
