import { describe, expect, it } from 'vitest';
import { OPENING_ENEMIES, OPENING_DURATION } from '../../rulebook/difficulty';
import type { EnemyId } from '../../rulebook/enemies';
import { createEndlessWaves, type EndlessWaves } from '../director';
import { createRng } from '../rng';

describe('createDirector', () => {
    it('only sends the opening enemies before the opening ends', () => {
        for (const seed of [1, 2, 3, 4, 5]) {
            const rng = createRng(seed);
            const director = createEndlessWaves(rng);
            const early = run(director, OPENING_DURATION - 1);

            expect(early.length).toBeGreaterThan(0);

            const onlyOpeningEnemies = early.every(({ enemy }) => OPENING_ENEMIES.includes(enemy));

            expect(onlyOpeningEnemies).toBe(true);
        }
    });

    it('opens up the whole roster after the opening', () => {
        const rng = createRng(1);
        const director = createEndlessWaves(rng);
        const spawned = run(director, OPENING_DURATION * 4);
        const later = spawned.filter(({ time }) => time > OPENING_DURATION);
        const hasNewEnemies = later.some(({ enemy }) => !OPENING_ENEMIES.includes(enemy));

        expect(hasNewEnemies).toBe(true);
    });
});

function run(director: EndlessWaves, seconds: number) {
    const dt = 1 / 30;

    const spawned: { enemy: EnemyId; time: number }[] = [];
    let time = 0;
    for (let n = 0; n < seconds / dt; n++) {
        time += dt;
        director.tick(
            dt,
            (enemy) => spawned.push({ enemy, time }),
            () => true,
        );
    }

    return spawned;
}
