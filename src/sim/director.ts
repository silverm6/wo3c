import { ENEMIES, type EnemyId } from '@/rulebook/enemies';
import { FIELD_HALF_WIDTH, SPAWN_Z } from '@/rulebook/rules';
import {
    BOSS_EVERY,
    BOSSES,
    OPENING_THEME,
    OPENING_WAVES,
    SPAWN_WINDOW,
    THEMES,
    WAVE_DURATION,
    waveBudget,
    type WaveTheme,
} from '@/rulebook/waves';
import type { Rng } from '@/sim/rng';

interface Spawn {
    at: number;
    enemy: EnemyId;
    x: number;
    z: number;
}

export type SpawnEnemy = (enemy: EnemyId, x: number, z: number, wave: number) => void;

const PACK_SPREAD = 1.2;
const SPAWN_DEPTH = 2;
const EDGE = 0.5;

export function createDirector(rng: Rng) {
    let wave = 1;
    let time = 0;
    let theme = themeFor(wave, undefined);
    let nextTheme = themeFor(wave + 1, theme);
    let schedule = buildSchedule(wave, theme);
    let cursor = 0;

    function themeFor(waveNumber: number, previous: WaveTheme | undefined) {
        return waveNumber <= OPENING_WAVES
            ? OPENING_THEME
            : rng.pick(THEMES.filter((candidate) => candidate !== previous));
    }

    function buildSchedule(waveNumber: number, waveTheme: WaveTheme) {
        const packs: { enemy: EnemyId; size: number }[] = [];
        let budget = waveBudget(waveNumber);
        while (budget > 0) {
            const entry = rng.weighted(waveTheme.entries, (candidate) => candidate.weight);
            const size = rng.int(entry.pack[0], entry.pack[1]);
            packs.push({ enemy: entry.enemy, size });
            budget -= ENEMIES[entry.enemy].threat * size;
        }

        const spawns: Spawn[] = [];
        if (waveNumber % BOSS_EVERY === 0) {
            spawns.push({ at: 0, enemy: BOSSES[(waveNumber / BOSS_EVERY - 1) % BOSSES.length]!, x: 0, z: SPAWN_Z });
        }

        const window = WAVE_DURATION * SPAWN_WINDOW;
        const limit = FIELD_HALF_WIDTH - EDGE;
        packs.forEach((pack, packIndex) => {
            const at = ((packIndex + rng.next()) / packs.length) * window;
            const center = rng.range(-limit, limit);
            for (let spawned = 0; spawned < pack.size; spawned++) {
                const x = Math.min(limit, Math.max(-limit, center + rng.range(-PACK_SPREAD, PACK_SPREAD)));
                spawns.push({ at, enemy: pack.enemy, x, z: SPAWN_Z + rng.range(0, SPAWN_DEPTH) });
            }
        });

        return spawns;
    }

    function tick(deltaTime: number, spawn: SpawnEnemy) {
        time += deltaTime;
        while (cursor < schedule.length && schedule[cursor]!.at <= time) {
            const next = schedule[cursor++]!;
            spawn(next.enemy, next.x, next.z, wave);
        }

        if (time < WAVE_DURATION) {
            return false;
        }

        wave++;
        time -= WAVE_DURATION;
        theme = nextTheme;
        nextTheme = themeFor(wave + 1, theme);
        schedule = buildSchedule(wave, theme);
        cursor = 0;
        return true;
    }

    return {
        get wave() {
            return wave;
        },
        get theme() {
            return theme;
        },
        get nextTheme() {
            return nextTheme;
        },
        get timeLeft() {
            return WAVE_DURATION - time;
        },
        tick,
    };
}
