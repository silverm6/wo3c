import { ENEMIES } from './enemies';
import { SQUAD_UNITS } from './squad';

const squadUnits = Object.values(SQUAD_UNITS);
const enemies = Object.values(ENEMIES);
export const UNIT_DEFINITIONS = [...squadUnits, ...enemies];

const models = UNIT_DEFINITIONS.map(({ model }) => model);
const uniqueModels = new Set(models);
export const UNIT_MODELS = [...uniqueModels];
