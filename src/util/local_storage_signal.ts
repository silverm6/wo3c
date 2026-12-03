import { makePersisted } from '@solid-primitives/storage';
import { createSignal, type Signal } from 'solid-js';

export function localStorageSignal<T>(name: string, initial: T) {
    const signal = createSignal(initial);

    return makePersisted<T, Signal<T>>(signal, { name, storage: localStorage });
}
