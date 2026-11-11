import { resolveStats, type AttackKind, type CombatStats, type UnitCombat } from '@/rulebook/combat';
import type { ModelId } from '@/rulebook/models';

export interface EnemyDefinition {
    model: ModelId;
    attack: AttackKind;
    stats: CombatStats;
    threat: number;
    xp: number;
    leakCost: number;
    boss: boolean;
}

type EnemyInput = Pick<EnemyDefinition, 'model' | 'threat' | 'xp'> &
    Partial<Pick<EnemyDefinition, 'leakCost' | 'boss'>> &
    UnitCombat;

export function enemy(input: EnemyInput): EnemyDefinition {
    return { leakCost: 1, boss: false, ...input, stats: resolveStats(input) };
}
