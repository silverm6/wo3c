import { describe, expect, it } from 'vitest';
import {
    difficulty,
    DIFFICULTY_PER_MINUTE,
    LATE_RAMP,
    RAMP_UP_AFTER_MINUTES,
    START_DIFFICULTY,
} from '@/rulebook/difficulty';

const RAMP_UP_AT = RAMP_UP_AFTER_MINUTES * 60;

describe('difficulty', () => {
    it('rises steadily, then faster once the ramp-up time has passed', () => {
        expect(difficulty(0)).toBe(START_DIFFICULTY);
        expect(difficulty(RAMP_UP_AT)).toBeCloseTo(START_DIFFICULTY + DIFFICULTY_PER_MINUTE * RAMP_UP_AFTER_MINUTES);
        expect(difficulty(RAMP_UP_AT / 2 + 60) - difficulty(RAMP_UP_AT / 2)).toBeCloseTo(DIFFICULTY_PER_MINUTE);
        expect(difficulty(RAMP_UP_AT + 60) - difficulty(RAMP_UP_AT)).toBeCloseTo(DIFFICULTY_PER_MINUTE * LATE_RAMP);
    });
});
