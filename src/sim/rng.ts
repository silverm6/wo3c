export type Rng = ReturnType<typeof createRng>;

export function createRng(seed: number) {
    let state = seed >>> 0;

    // The next random number between 0 and 1. The same seed always gives the same sequence.
    function next() {
        state = (state + 0x6d2b79f5) >>> 0;
        let mixed = state;
        mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1);
        mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);

        return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
    }

    function float(min: number, max: number) {
        return min + next() * (max - min);
    }

    function intInclusive(min: number, max: number) {
        const value = float(min, max + 1);

        return Math.floor(value);
    }

    function pick<T>(items: T[]) {
        return items[Math.floor(next() * items.length)] as T;
    }

    // Each item's chance is its weight divided by the total weight.
    function pickWeighted<T>(items: T[], weight: (item: T) => number) {
        let roll = next() * items.reduce((total, item) => total + weight(item), 0);
        for (const item of items) {
            roll -= weight(item);
            if (roll < 0) {
                return item;
            }
        }

        return items.at(-1) as T;
    }

    return { next, float, intInclusive, pick, pickWeighted };
}
