import { makePersisted } from '@solid-primitives/storage';
import { createSignal, type Signal } from 'solid-js';

export function persisted<T>(name: string, initial: T) {
    return makePersisted<T, Signal<T>>(createSignal(initial), { name });
}
