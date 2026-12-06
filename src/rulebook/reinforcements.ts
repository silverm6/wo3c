import type { ReinforcementRules } from './squad';

export const REINFORCEMENT_FIRST_AT = 5;
export const REINFORCEMENT_INTERVAL = 20;
export const REINFORCEMENT_SPEED = 4.5;
export const REINFORCEMENT_MULTIPLY_FACTOR = 2;
export const REINFORCEMENT_MULTIPLY_WEIGHT = 0.25;

// The base count grows by 25% for every minute of the run. Upgrade bonuses then multiply that. The result is always at
// least 1 and never more than the unit's limit per pick.
export function reinforcementSize(perPick: number, { maxTroops }: ReinforcementRules, time: number, bonus: number) {
    const reinforcementGrowthPerMinute = 0.25;

    const grown = Math.round(perPick * (1 + reinforcementGrowthPerMinute * (time / 60)) * (1 + bonus));

    return Math.min(maxTroops, Math.max(1, grown));
}
