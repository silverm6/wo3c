import { describe, expect, it } from 'vitest';
import { xpToLevelUp } from '../upgrades';

describe('xpToLevelUp', () => {
    it('follows the base curve before leveling slows down', () => {
        expect(xpToLevelUp(1)).toBe(5);
        expect(xpToLevelUp(10)).toBe(99);
        expect(xpToLevelUp(28)).toBe(577);
    });

    it('costs twice as much and climbs twice as fast from level 29', () => {
        expect(xpToLevelUp(29)).toBe(1231);
        expect(xpToLevelUp(30)).toBe(1390);
        expect(xpToLevelUp(45)).toBe(4930);
    });
});
