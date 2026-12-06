export function linearInterpolation(from: number, to: number, amount: number) {
    return from + (to - from) * amount;
}

export function smoothstep(value: number) {
    return value * value * (3 - 2 * value);
}

export function clampBetweenZeroAndOne(value: number) {
    return Math.min(1, Math.max(0, value));
}
