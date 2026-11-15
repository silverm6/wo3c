import { footmen } from '@/rulebook/squad/footmen';
import { knights } from '@/rulebook/squad/knights';
import { taurens } from '@/rulebook/squad/taurens';
import { treants } from '@/rulebook/squad/treants';
import { archers } from '@/rulebook/squad/archers';
import { huntresses } from '@/rulebook/squad/huntresses';
import { griffins } from '@/rulebook/squad/griffins';
import { giants } from '@/rulebook/squad/giants';
import type { SquadLine, SquadUnitDefinition } from '@/rulebook/squad_unit';

export type { SquadLine, SquadUnitDefinition };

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
