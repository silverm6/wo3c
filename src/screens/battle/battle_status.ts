import { createStore, reconcile } from 'solid-js/store';
import type { Game } from '@/sim/game';

function readStatus(game: Game) {
    const { progression } = game;

    return {
        lives: game.lives,
        score: game.score,
        seconds: Math.floor(game.time),
        kills: game.kills,
        level: progression.level,
        xp: progression.xp,
        xpNeeded: progression.xpNeeded,
        charges: { ...progression.charges },
        units: progression.units.map(({ id, level, bodies }) => ({ id, level, bodies })),
        globals: progression.globals.map(({ id, level }) => ({ id, level })),
    };
}

export type BattleStatus = ReturnType<typeof readStatus>;

export function createBattleStatus(game: Game) {
    const [status, setStatus] = createStore(readStatus(game));

    function sync() {
        setStatus(reconcile(readStatus(game)));
    }

    return { status, sync };
}
