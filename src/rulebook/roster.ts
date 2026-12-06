import { ENEMIES } from './enemies';
import { SQUAD_UNITS } from './squad';

const squadUnits = Object.values(SQUAD_UNITS);
const enemies = Object.values(ENEMIES);
const unitDefinitions = [...squadUnits, ...enemies];
const models = unitDefinitions.map(({ model }) => model);
const uniqueModels = new Set(models);

export const UNIT_DEFINITIONS = unitDefinitions;
export const UNIT_MODELS = [...uniqueModels];
