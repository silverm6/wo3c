import { footmen } from '@/rulebook/units/footmen';
import { knights } from '@/rulebook/units/knights';
import { taurens } from '@/rulebook/units/taurens';
import { treants } from '@/rulebook/units/treants';
import { archers } from '@/rulebook/units/archers';
import { huntresses } from '@/rulebook/units/huntresses';
import { griffins } from '@/rulebook/units/griffins';
import { giants } from '@/rulebook/units/giants';
import type { SquadLine, SquadUnitDefinition, UnitPerk } from '@/rulebook/squad_unit';

export type { SquadLine, SquadUnitDefinition, UnitPerk };

const squadUnits = {
    footmen,
    knights,
    taurens,
    treants,
    archers,
    huntresses,
    griffins,
    giants,
};

export type SquadUnitId = keyof typeof squadUnits;
export const SQUAD_UNITS: Record<SquadUnitId, SquadUnitDefinition> = squadUnits;
export const SQUAD_UNIT_IDS = Object.keys(squadUnits) as SquadUnitId[];
export const STARTING_UNIT: SquadUnitId = 'archers';
