export function removeItem<T>(list: T[], item: T) {
    const index = list.indexOf(item);
    list.splice(index, 1);
}
