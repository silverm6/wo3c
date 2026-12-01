import { OPENING_ENEMIES } from '@/rulebook/difficulty';
import type { EnemyId } from '@/rulebook/enemies';
import { SQUAD_UNITS, type SquadUnitId } from '@/rulebook/squad';

export interface FixedWaves {
    interval: number;
    size: number;
    enemies: EnemyId[];
}

export interface BattleDefinition {
    squad: { unit: SquadUnitId; bodies: number };
    waves?: FixedWaves;
}

const battles = {
    endless: { squad: { unit: 'archers', bodies: SQUAD_UNITS.archers.perPick } },
    test: {
        squad: { unit: 'archers', bodies: 2 },
        waves: { interval: 10, size: 3, enemies: OPENING_ENEMIES },
    },
} satisfies Record<string, BattleDefinition>;

export type BattleId = keyof typeof battles;
export const BATTLES: Record<BattleId, BattleDefinition> = battles;
