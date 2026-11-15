export function removeAt<T>(list: T[], index: number) {
    list[index] = list.at(-1) as T;
    list.pop();
}
