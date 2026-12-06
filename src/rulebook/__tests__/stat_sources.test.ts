import { describe, expect, it } from 'vitest';
import { DEFAULT_COMBAT_STATS } from '../combat';
import { ENEMIES } from '../enemies';
import { SQUAD_UNITS } from '../squad';
import { STAT_CAPS } from '../stats';
import { GLOBAL_UPGRADES, PERKS } from '../upgrades';

type DefaultedStat = keyof typeof DEFAULT_COMBAT_STATS;

const DEFAULTED_STATS = Object.keys(DEFAULT_COMBAT_STATS) as DefaultedStat[];
const ENEMY_STATS = Object.values(ENEMIES).map((enemy) => enemy.stats);
const SQUAD_STATS = Object.values(SQUAD_UNITS).map((unit) => unit.stats);
const DEFINITION_STATS = [...ENEMY_STATS, ...SQUAD_STATS];
const PERK_STATS: string[] = Object.keys(PERKS);
const GLOBAL_UPGRADE_STATS: string[] = Object.values(GLOBAL_UPGRADES).map((upgrade) => upgrade.stat);
const UPGRADED_STAT_LIST = [...PERK_STATS, ...GLOBAL_UPGRADE_STATS];
const UPGRADED_STATS = new Set(UPGRADED_STAT_LIST);

describe('stat sources', () => {
    it('gives every combat stat a unit or enemy that sets it, or an upgrade that raises it', () => {
        const sourceless = DEFAULTED_STATS.filter((stat) => !hasSource(stat));

        expect(sourceless).toEqual([]);
    });

    it('only caps stats that an upgrade can raise', () => {
        const cappedStats = Object.keys(STAT_CAPS);
        const unraisable = cappedStats.filter((stat) => !UPGRADED_STATS.has(stat));

        expect(unraisable).toEqual([]);
    });
});

function hasSource(stat: DefaultedStat) {
    const setByDefinition = DEFINITION_STATS.some((stats) => stats[stat] !== DEFAULT_COMBAT_STATS[stat]);

    return setByDefinition || UPGRADED_STATS.has(stat);
}
