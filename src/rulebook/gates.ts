import type { GateRules } from './squad';

export const GATE_FIRST_AT = 5;
export const GATE_INTERVAL = 20;
export const GATE_SPEED = 4.5;
export const GATE_GROWTH_PER_MINUTE = 0.25;
export const MAX_SQUAD_BODIES = 40;
export const GATE_MULTIPLY_FACTOR = 2;
export const GATE_MULTIPLY_MIN_BODIES = 3;

export function gateBodyCount(perPick: number, { maxBodies }: GateRules, time: number, bonus: number) {
    const grown = Math.round(perPick * (1 + GATE_GROWTH_PER_MINUTE * (time / 60)) * (1 + bonus));

    return Math.min(maxBodies, Math.max(1, grown));
}
