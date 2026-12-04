export function lerp(from: number, to: number, amount: number) {
    return from + (to - from) * amount;
}

export function smoothstep(value: number) {
    return value * value * (3 - 2 * value);
}

export function clamp01(value: number) {
    return Math.min(1, Math.max(0, value));
}
