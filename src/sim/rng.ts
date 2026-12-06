import { uniformFloat64 } from 'pure-rand/distribution/uniformFloat64';
import { uniformInt } from 'pure-rand/distribution/uniformInt';
import { mersenne } from 'pure-rand/generator/mersenne';

export type Rng = ReturnType<typeof createRng>;

export function createRng(seed: number) {
    const generator = mersenne(seed);

    function next() {
        return uniformFloat64(generator);
    }

    function float(min: number, max: number) {
        return min + next() * (max - min);
    }

    function intInclusive(min: number, max: number) {
        return uniformInt(generator, min, max);
    }

    function pick<T>(items: T[]) {
        const index = intInclusive(0, items.length - 1);

        return items[index] as T;
    }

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
