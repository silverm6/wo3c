import { OPENING_ENEMIES } from './difficulty';
import type { EnemyId } from './enemies';
import { SQUAD_UNITS, type StartingSquad } from './squad';

export interface FixedWaves {
    secondsBetweenWaves: number;
    packSize: number;
    enemies: EnemyId[];
}

export interface BattleDefinition {
    squad: StartingSquad;
    upgradesEnabled: boolean;
    waves?: FixedWaves;
}

const battles = {
    endless: { squad: { archers: SQUAD_UNITS.archers.bodiesPerPick }, upgradesEnabled: true },
    test: {
        squad: { archers: 3, huntresses: 1 },
        upgradesEnabled: false,
        waves: { secondsBetweenWaves: 10 / 1.3, packSize: 3, enemies: OPENING_ENEMIES },
    },
} satisfies { [key: string]: BattleDefinition };

export type BattleId = keyof typeof battles;
export const BATTLES: { [Key in BattleId]: BattleDefinition } = battles;
