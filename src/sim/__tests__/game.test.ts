import { describe, expect, it } from 'vitest';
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
    return events.filter((event) => event.kind === kind && event.unit.kind === unitKind).length;
}

describe('createGame', () => {
    it('plays out identically for the same seed', () => {
        const first = play(7, 120).game;
        const second = play(7, 120).game;
        expect([second.time, second.score, second.kills, second.leaks, second.lives]).toEqual([
            first.time,
            first.score,
            first.kills,
            first.leaks,
            first.lives,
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
        expect(game.progression.units[0]!.damageDealt).toBeGreaterThan(0);
    });

    it('reports every enemy that enters and leaves the field', () => {
        const { game, events } = play(1, 300);
        const gone = count(events, 'died', 'enemy') + count(events, 'removed', 'enemy');
        expect(count(events, 'spawned', 'enemy')).toBe(gone + game.enemies.length);
        expect(count(events, 'died', 'enemy')).toBe(game.kills);
        expect(count(events, 'spawned', 'squad')).toBe(game.squad.length);
    });

    it('ends when the lives run out and then stops advancing', () => {
        const { game } = play(1, 3600);
        expect(game.over).toBe(true);
        expect(game.lives).toBe(0);
        expect(game.leaks).toBeGreaterThan(0);

        const time = game.time;
        game.tick(DT);
        expect(game.time).toBe(time);
    });

    it('pauses while an upgrade choice is pending', () => {
        const game = createGame({ seed: 1 });
        expect(game.progression.choice).toBeDefined();
        game.tick(DT);
        expect(game.time).toBe(0);

        game.choose(0);
        expect(game.squad.length).toBeGreaterThan(0);
        game.tick(DT);
        expect(game.time).toBe(DT);
    });
});
