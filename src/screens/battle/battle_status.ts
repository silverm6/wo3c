import { createStore, reconcile } from 'solid-js/store';
import type { Game } from '../../sim/game';

function readStatus(game: Game) {
    const { progression } = game;

    return {
        score: game.score,
        seconds: Math.floor(game.time),
        kills: game.kills,
        level: progression.level,
        xp: progression.xp,
        xpNeeded: progression.xpToNextLevel,
        units: progression.units.map(({ id, level, bodies }) => ({ id, level, bodies })),
        globalUpgrades: progression.globalUpgrades.map(({ id, level }) => ({ id, level })),
    };
}

export type BattleStatus = ReturnType<typeof readStatus>;

export function createBattleStatus(game: Game) {
    const [status, setStatus] = createStore(readStatus(game));

    function refresh() {
        setStatus(reconcile(readStatus(game)));
    }

    return { status, refresh };
}
