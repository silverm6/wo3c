import { OPENING_ENEMIES } from './difficulty';
import type { EnemyId } from './enemies';
import { SQUAD_UNITS, type StartingSquad } from './squad';

export interface FixedWaves {
    interval: number;
    size: number;
    enemies: EnemyId[];
}

export interface BattleDefinition {
    squad: StartingSquad;
    upgrades: boolean;
    waves?: FixedWaves;
}

const battles = {
    endless: { squad: { archers: SQUAD_UNITS.archers.perPick }, upgrades: true },
    test: {
        squad: { archers: 3, huntresses: 1 },
        upgrades: false,
        waves: { interval: 10 / 1.3, size: 3, enemies: OPENING_ENEMIES },
    },
} satisfies { [key: string]: BattleDefinition };

export type BattleId = keyof typeof battles;
export const BATTLES: { [Key in BattleId]: BattleDefinition } = battles;
