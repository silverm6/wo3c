import { createStore, reconcile } from 'solid-js/store';
import type { Game } from '../../sim/game';

export type BattleStatus = ReturnType<typeof readStatus>;

export function createBattleStatus(game: Game) {
    const initialStatus = readStatus(game);
    const [status, setStatus] = createStore(initialStatus);

    function refresh() {
        const latest = readStatus(game);
        const merge = reconcile(latest);
        setStatus(merge);
    }

    return { status, refresh };
}

function readStatus(game: Game) {
    const { progression } = game;

    return {
        score: game.score,
        seconds: Math.floor(game.time),
        kills: game.kills,
        level: progression.level,
        xp: progression.xp,
        xpNeeded: progression.xpToNextLevel,
        units: progression.units.map(({ id, level, troops }) => ({ id, level, troops })),
        globalUpgrades: progression.globalUpgrades.map(({ id, level, bonus }) => ({ id, level, bonus })),
    };
}
