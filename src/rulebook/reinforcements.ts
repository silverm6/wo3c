import type { ReinforcementRules } from './squad';

export const REINFORCEMENT_FIRST_AT = 5;
export const REINFORCEMENT_INTERVAL = 20;
export const REINFORCEMENT_SPEED = 4.5;
const REINFORCEMENT_GROWTH_PER_MINUTE = 0.25;
export const MAX_SQUAD_TROOPS = 40;
export const REINFORCEMENT_MULTIPLY_FACTOR = 2;
export const REINFORCEMENT_MULTIPLY_MIN_TROOPS = 3;

export function reinforcementSize(perPick: number, { maxTroops }: ReinforcementRules, time: number, bonus: number) {
    const grown = Math.round(perPick * (1 + REINFORCEMENT_GROWTH_PER_MINUTE * (time / 60)) * (1 + bonus));

    return Math.min(maxTroops, Math.max(1, grown));
}
