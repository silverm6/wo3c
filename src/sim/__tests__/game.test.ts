import { describe, expect, it } from 'vitest';
import { SQUAD_Z } from '../../rulebook/rules';
import type { SimEvent } from '../entities';
import { xpToLevelUp } from '../../rulebook/upgrades';
import { createGame, type Game } from '../game';

const DT = 1 / 30;
const FULL_GAME_TIMEOUT = 30_000;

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

    it('turns every collected xp orb into progression xp', () => {
        let expectedXp = 0;
        const game: Game = createGame({
            seed: 5,
            onEvent: (event) => {
                if (event.kind === 'collected' && event.orb.kind === 'xp') {
                    const tome = game.progression.globalUpgrades.find((owned) => owned.id === 'tome');
                    expectedXp += event.orb.amount * (1 + (tome?.bonus ?? 0));
                }
            },
        });
        for (let n = 0; n < 180 / DT && !game.defeated; n++) {
            if (game.progression.offeredCards !== undefined) {
                game.chooseCard(0);
            }
            game.tick(DT);
        }

        expect(expectedXp).toBeGreaterThan(0);
        expect(totalXp(game)).toBeCloseTo(expectedXp, 6);
    });

    it('reports every unit that enters and leaves the field', () => {
        const { game, events } = play(1, 300);
        const enemiesSpawned = count(events, 'spawned', 'enemy');
        const enemiesDied = count(events, 'died', 'enemy');
        const squadSpawned = count(events, 'spawned', 'squad');
        const squadDied = count(events, 'died', 'squad');

        expect(enemiesSpawned).toBe(enemiesDied + game.enemies.length);
        expect(enemiesDied).toBe(game.kills);
        expect(squadSpawned).toBe(squadDied + game.squadMembers.length);
    });

    it(
        'reports every level gained and every orb collected',
        () => {
            const { game, events } = play(1, 3600);
            const levels = events.filter((event) => event.kind === 'leveled').map((event) => event.level);
            const everyLevel = Array.from({ length: game.progression.level - 1 }, (_, index) => index + 2);

            expect(levels).toEqual(everyLevel);

            const collectedAny = events.some((event) => event.kind === 'collected');

            expect(collectedAny).toBe(true);
        },
        FULL_GAME_TIMEOUT,
    );

    it(
        'ends when the whole squad is dead and then stops advancing',
        () => {
            const { game, events } = play(1, 3600);

            expect(game.defeated).toBe(true);
            expect(game.squadMembers).toHaveLength(0);

            const allTroopsLost = game.squadGroups.every((group) => group.members.length === 0);

            expect(allTroopsLost).toBe(true);

            const defeats = events.filter((event) => event.kind === 'defeated');

            expect(defeats).toHaveLength(1);

            const time = game.time;

            game.tick(DT);

            expect(game.time).toBe(time);
        },
        FULL_GAME_TIMEOUT,
    );

    it('holds every enemy at the line in front of the squad', () => {
        const game = createGame({ seed: 3, startingSquad: { footmen: 2 } });

        for (let n = 0; n < 120 / DT && !game.defeated; n++) {
            if (game.progression.offeredCards !== undefined) {
                game.chooseCard(0);
            }
            game.tick(DT);
            for (const enemy of game.enemies) {
                expect(enemy.z).toBeGreaterThan(SQUAD_Z + enemy.stats.radius);
            }
        }
    });

    it('pauses while an upgrade choice is pending', () => {
        const game = createGame({ seed: 1 });
        while (game.progression.offeredCards === undefined) {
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
        const game = createGame({ seed: 1 });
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

function play(seed: number, seconds: number) {
    const events: SimEvent[] = [];
    const game = createGame({ seed, onEvent: (event) => events.push(event) });
    for (let n = 0; n < seconds / DT && !game.defeated; n++) {
        if (game.progression.offeredCards !== undefined) {
            game.chooseCard(0);
        }
        game.tick(DT);
    }

    return { game, events };
}

function totalXp(game: Game) {
    let total = game.progression.xp;
    for (let level = 1; level < game.progression.level; level++) {
        total += xpToLevelUp(level);
    }

    return total;
}

function count(events: SimEvent[], kind: SimEvent['kind'], unitKind: 'squad' | 'enemy') {
    return events.filter((event) => event.kind === kind && 'unit' in event && event.unit.kind === unitKind).length;
}
