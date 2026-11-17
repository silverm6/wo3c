import { describe, expect, it } from 'vitest';
import { SQUAD_Z } from '@/rulebook/rules';
import type { SimEvent } from '@/sim/entities';
import { createGame } from '@/sim/game';

const DT = 1 / 30;

function play(seed: number, seconds: number) {
    const events: SimEvent[] = [];
    const game = createGame({ seed, startingUnit: 'archers', onEvent: (event) => events.push(event) });
    for (let n = 0; n < seconds / DT && !game.over; n++) {
        if (game.progression.choice) {
            game.choose(0);
        }
        game.tick(DT);
    }

    return { game, events };
}

function count(events: SimEvent[], kind: SimEvent['kind'], unitKind: 'squad' | 'enemy') {
    return events.filter((event) => event.kind === kind && 'unit' in event && event.unit.kind === unitKind).length;
}

describe('createGame', () => {
    it('plays out identically for the same seed', () => {
        const first = play(7, 120).game;
        const second = play(7, 120).game;
        expect([second.time, second.score, second.kills, second.squad.length]).toEqual([
            first.time,
            first.score,
            first.kills,
            first.squad.length,
        ]);
        expect(second.enemies.map((enemy) => [enemy.x, enemy.z, enemy.hp])).toEqual(
            first.enemies.map((enemy) => [enemy.x, enemy.z, enemy.hp]),
        );
    });

    it('lets the squad kill enemies, earn score and level up', () => {
        const { game } = play(1, 60);
        expect(game.kills).toBeGreaterThan(0);
        expect(game.score).toBeGreaterThan(0);
        expect(game.progression.level).toBeGreaterThan(1);
    });

    it('reports every unit that enters and leaves the field', () => {
        const { game, events } = play(1, 300);
        expect(count(events, 'spawned', 'enemy')).toBe(count(events, 'died', 'enemy') + game.enemies.length);
        expect(count(events, 'died', 'enemy')).toBe(game.kills);
        expect(count(events, 'spawned', 'squad')).toBe(count(events, 'died', 'squad') + game.squad.length);
    });

    it('reports every level gained and every orb collected', () => {
        const { game, events } = play(1, 3600);
        const levels = events.filter((event) => event.kind === 'leveled').map((event) => event.level);
        expect(levels).toEqual(Array.from({ length: game.progression.level - 1 }, (_, index) => index + 2));
        expect(events.some((event) => event.kind === 'collected')).toBe(true);
    });

    it('ends when the whole squad is dead and then stops advancing', () => {
        const { game, events } = play(1, 3600);
        expect(game.over).toBe(true);
        expect(game.squad).toHaveLength(0);
        expect(game.progression.units.every((owned) => owned.bodies === 0)).toBe(true);
        expect(events.filter((event) => event.kind === 'defeated')).toHaveLength(1);

        const time = game.time;
        game.tick(DT);
        expect(game.time).toBe(time);
    });

    it('holds every enemy at the line in front of the squad', () => {
        const game = createGame({ seed: 3, startingUnit: 'footmen' });
        for (let n = 0; n < 120 / DT && !game.over; n++) {
            if (game.progression.choice) {
                game.choose(0);
            }
            game.tick(DT);
            for (const enemy of game.enemies) {
                expect(enemy.z).toBeGreaterThan(SQUAD_Z + enemy.stats.radius);
            }
        }
    });

    it('keeps ranged enemies at a distance from the squad', () => {
        const game = createGame({ seed: 5, startingUnit: 'footmen' });
        let closest = Infinity;
        for (let n = 0; n < 240 / DT && !game.over; n++) {
            if (game.progression.choice) {
                game.choose(0);
            }
            game.tick(DT);
            for (const enemy of game.enemies) {
                if (enemy.definition.attack === 'ranged') {
                    closest = Math.min(closest, enemy.z - enemy.stats.radius);
                }
            }
        }

        expect(closest).toBeGreaterThan(1);
    });

    it('pauses while an upgrade choice is pending', () => {
        const game = createGame({ seed: 1, startingUnit: 'archers' });
        while (!game.progression.choice) {
            game.tick(DT);
        }

        const time = game.time;
        expect(game.paused).toBe(true);
        game.tick(DT);
        expect(game.time).toBe(time);

        game.choose(0);
        game.tick(DT);
        expect(game.time).toBeGreaterThan(time);
    });

    it('stays still while suspended', () => {
        const game = createGame({ seed: 1, startingUnit: 'archers' });
        game.tick(DT);
        const time = game.time;

        game.suspend(true);
        expect(game.paused).toBe(true);
        game.tick(DT);
        expect(game.time).toBe(time);

        game.suspend(false);
        expect(game.paused).toBe(false);
        game.tick(DT);
        expect(game.time).toBeGreaterThan(time);
    });
});
