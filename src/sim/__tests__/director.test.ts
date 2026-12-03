import { describe, expect, it } from 'vitest';
import { BATTLES } from '../../rulebook/battles';
import { OPENING_ENEMIES, OPENING_TIME } from '../../rulebook/difficulty';
import type { EnemyId } from '../../rulebook/enemies';
import { createDirector, createFixedWaves, type Director } from '../director';
import { createRng } from '../rng';

const DT = 1 / 30;

function run(director: Director, seconds: number) {
    const spawned: { enemy: EnemyId; time: number }[] = [];
    let time = 0;
    for (let n = 0; n < seconds / DT; n++) {
        time += DT;
        director.tick(
            DT,
            (enemy) => spawned.push({ enemy, time }),
            () => true,
        );
    }

    return spawned;
}

describe('createDirector', () => {
    it('only sends the opening enemies before the opening ends', () => {
        for (const seed of [1, 2, 3, 4, 5]) {
            const rng = createRng(seed);
            const director = createDirector(rng);
            const early = run(director, OPENING_TIME - 1);
            expect(early.length).toBeGreaterThan(0);
            expect(early.every(({ enemy }) => OPENING_ENEMIES.includes(enemy))).toBe(true);
        }
    });

    it('opens up the whole roster after the opening', () => {
        const rng = createRng(1);
        const director = createDirector(rng);
        const spawned = run(director, OPENING_TIME * 4);
        const later = spawned.filter(({ time }) => time > OPENING_TIME);
        expect(later.some(({ enemy }) => !OPENING_ENEMIES.includes(enemy))).toBe(true);
    });
});

describe('createFixedWaves', () => {
    it('sends a wave of the set size at every interval', () => {
        const waves = BATTLES.test.waves!;
        const rng = createRng(1);
        const director = createFixedWaves(rng, waves);
        const spawned = run(director, waves.interval * 3 - DT);
        expect(spawned).toHaveLength(waves.size * 3);
        expect(spawned.every(({ enemy }) => waves.enemies.includes(enemy))).toBe(true);
    });
});
