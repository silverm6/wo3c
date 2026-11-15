import { resolveStats, type AttackKind, type CombatStats, type UnitCombat } from '@/rulebook/combat';
import type { ModelId } from '@/rulebook/models';
import type { UnitPerk } from '@/rulebook/upgrades';

export type SquadLine = 'front' | 'back';

export interface SquadUnitDefinition {
    name: string;
    model: ModelId;
    line: SquadLine;
    perPick: number;
    attack: AttackKind;
    stats: CombatStats;
    perks: UnitPerk[];
}

type SquadUnitInput = Omit<SquadUnitDefinition, 'attack' | 'stats'> & UnitCombat;

export function squadUnit(input: SquadUnitInput): SquadUnitDefinition {
    return { ...input, stats: resolveStats(input) };
}
