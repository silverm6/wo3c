import { describe, expect, it } from 'vitest';
import { BATTLES } from '../../rulebook/battles';
import { SQUAD_Z } from '../../rulebook/rules';
import type { SimEvent } from '../entities';
import { createGame } from '../game';

const DT = 1 / 30;

function play(seed: number, seconds: number) {
    const events: SimEvent[] = [];
    const game = createGame({ seed, battle: BATTLES.endless, onEvent: (event) => events.push(event) });
    for (let n = 0; n < seconds / DT && !game.defeated; n++) {
        if (game.progression.offeredCards) {
            game.chooseCard(0);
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
        expect([second.time, second.score, second.kills, second.squadMembers.length]).toEqual([
            first.time,
            first.score,
            first.kills,
            first.squadMembers.length,
        ]);
        const firstEnemies = first.enemies.map((enemy) => [enemy.x, enemy.z, enemy.hp]);
        const secondEnemies = second.enemies.map((enemy) => [enemy.x, enemy.z, enemy.hp]);
        expect(secondEnemies).toEqual(firstEnemies);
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
        expect(count(events, 'spawned', 'squad')).toBe(count(events, 'died', 'squad') + game.squadMembers.length);
    });

    it('reports every level gained and every orb collected', () => {
        const { game, events } = play(1, 3600);
        const levels = events.filter((event) => event.kind === 'leveled').map((event) => event.level);
        const everyLevel = Array.from({ length: game.progression.level - 1 }, (_, index) => index + 2);
        expect(levels).toEqual(everyLevel);
        expect(events.some((event) => event.kind === 'collected')).toBe(true);
    });

    it('ends when the whole squad is dead and then stops advancing', () => {
        const { game, events } = play(1, 3600);
        expect(game.defeated).toBe(true);
        expect(game.squadMembers).toHaveLength(0);
        expect(game.progression.units.every((owned) => owned.bodies === 0)).toBe(true);
        const defeats = events.filter((event) => event.kind === 'defeated');
        expect(defeats).toHaveLength(1);

        const time = game.time;
        game.tick(DT);
        expect(game.time).toBe(time);
    });

    it('holds every enemy at the line in front of the squad', () => {
        const game = createGame({ seed: 3, battle: { squad: { footmen: 2 }, upgradesEnabled: true } });
        for (let n = 0; n < 120 / DT && !game.defeated; n++) {
            if (game.progression.offeredCards) {
                game.chooseCard(0);
            }
            game.tick(DT);
            for (const enemy of game.enemies) {
                expect(enemy.z).toBeGreaterThan(SQUAD_Z + enemy.stats.radius);
            }
        }
    });

    it('keeps the test battle free of gates and upgrade choices', () => {
        const events: SimEvent[] = [];
        const game = createGame({ seed: 1, battle: BATTLES.test, onEvent: (event) => events.push(event) });
        for (let n = 0; n < 120 / DT && !game.defeated; n++) {
            game.tick(DT);
            expect(game.progression.offeredCards).toBeUndefined();
            expect(game.gates).toHaveLength(0);
        }

        expect(events.some((event) => event.kind === 'collected')).toBe(true);
        expect(game.progression.level).toBe(1);
        const bodies = game.progression.units.map((owned) => [owned.id, owned.bodies]);
        expect(bodies).toEqual([
            ['archers', 3],
            ['huntresses', 1],
        ]);
    });

    it('pauses while an upgrade choice is pending', () => {
        const game = createGame({ seed: 1, battle: BATTLES.endless });
        while (!game.progression.offeredCards) {
            game.tick(DT);
        }

        const time = game.time;
        expect(game.paused).toBe(true);
        game.tick(DT);
        expect(game.time).toBe(time);

        game.chooseCard(0);
        game.tick(DT);
        expect(game.time).toBeGreaterThan(time);
    });

    it('stays still while suspended', () => {
        const game = createGame({ seed: 1, battle: BATTLES.endless });
        game.tick(DT);
        const time = game.time;

        game.setPausedByPlayer(true);
        expect(game.paused).toBe(true);
        game.tick(DT);
        expect(game.time).toBe(time);

        game.setPausedByPlayer(false);
        expect(game.paused).toBe(false);
        game.tick(DT);
        expect(game.time).toBeGreaterThan(time);
    });
});
