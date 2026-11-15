import { resolveStats, type AttackKind, type CombatStats, type UnitCombat } from '@/rulebook/combat';
import type { ModelId } from '@/rulebook/models';
import type { UnitPerk } from '@/rulebook/upgrades';

export type SquadLine = 'front' | 'back';

export interface SquadUnitDefinition {
    name: string;
    model: ModelId;
    scale: number;
    line: SquadLine;
    perPick: number;
    attack: AttackKind;
    stats: CombatStats;
    perks: UnitPerk[];
}

type SquadUnitInput = Omit<SquadUnitDefinition, 'attack' | 'stats' | 'scale'> &
    Partial<Pick<SquadUnitDefinition, 'scale'>> &
    UnitCombat;

export function squadUnit(input: SquadUnitInput): SquadUnitDefinition {
    return { scale: 1, ...input, stats: resolveStats(input) };
}
