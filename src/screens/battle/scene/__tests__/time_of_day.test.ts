import { describe, expect, it } from 'vitest';
import { AFTERNOON } from '../../../../render/lighting';
import { BOSS_INTERVAL } from '../../../../rulebook/difficulty';
import { createTimeOfDay } from '../time_of_day';

describe('createTimeOfDay', () => {
    it('keeps the afternoon light until the first boss arrives', () => {
        const afternoon = {
            sunColor: AFTERNOON.sunColor.asArray(),
            sunIntensity: AFTERNOON.sunIntensity,
            sunDirection: AFTERNOON.sunDirection.asArray(),
        };
        const atStart = sunAt(0);
        const beforeFirstBoss = sunAt(BOSS_INTERVAL - 1);

        expect(atStart).toEqual(afternoon);
        expect(beforeFirstBoss).toEqual(afternoon);
    });

    it('lowers the sun into dusk after the first boss', () => {
        const dusk = sunAt(BOSS_INTERVAL * 2 - 1);

        expect(dusk.sunDirection[1]).toBeGreaterThan(AFTERNOON.sunDirection.y);
        expect(dusk.sunColor[2]).toBeLessThan(AFTERNOON.sunColor.b);
    });

    it('blends gradually rather than snapping when a boss arrives', () => {
        const before = sunAt(BOSS_INTERVAL).sunDirection[1];
        const during = sunAt(BOSS_INTERVAL + 10).sunDirection[1];
        const after = sunAt(BOSS_INTERVAL * 2 - 1).sunDirection[1];

        expect(during).toBeGreaterThan(before);
        expect(during).toBeLessThan(after);
    });

    it('turns to a dimmer, bluer night after the second boss and stays there', () => {
        const night = sunAt(BOSS_INTERVAL * 3);

        expect(night.sunIntensity).toBeLessThan(AFTERNOON.sunIntensity);
        expect(night.sunColor[2]).toBeGreaterThan(night.sunColor[0]);

        const muchLater = sunAt(BOSS_INTERVAL * 20);

        expect(muchLater).toEqual(night);
    });
});

function sunAt(runTime: number) {
    const timeOfDay = createTimeOfDay();
    const { sunColor, sunIntensity, sunDirection } = timeOfDay.daylightAt(runTime);

    return { sunColor: sunColor.asArray(), sunIntensity, sunDirection: sunDirection.asArray() };
}
