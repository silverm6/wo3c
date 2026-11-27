export const GATE_FIRST_AT = 5;
export const GATE_INTERVAL = 20;
export const GATE_SPEED = 4.5;
export const GATE_GROWTH_PER_MINUTE = 0.25;
export const MAX_SQUAD_BODIES = 40;
export const MULTIPLY_FACTOR = 2;
export const MULTIPLY_MIN_BODIES = 3;

export function gateBodies(perPick: number, time: number) {
    return Math.max(1, Math.round(perPick * (1 + GATE_GROWTH_PER_MINUTE * (time / 60))));
}
