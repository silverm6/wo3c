import { resolveStats, type AttackKind, type CombatStats, type UnitCombat } from '@/rulebook/combat';
import type { ModelId } from '@/rulebook/models';

export interface EnemyDefinition {
    model: ModelId;
    scale: number;
    attack: AttackKind;
    stats: CombatStats;
    threat: number;
    xp: number;
    leakCost: number;
    boss: boolean;
}

type EnemyInput = Pick<EnemyDefinition, 'model' | 'threat' | 'xp'> &
    Partial<Pick<EnemyDefinition, 'scale' | 'leakCost' | 'boss'>> &
    UnitCombat;

export function enemy(input: EnemyInput): EnemyDefinition {
    return { scale: 1, leakCost: 1, boss: false, ...input, stats: resolveStats(input) };
}
