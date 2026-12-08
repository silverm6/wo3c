import type { SquadUnitId } from '../../rulebook/squad';
import type { GlobalUpgradeId, UnitPerk } from '../../rulebook/upgrades';

const ICON_URLS = import.meta.glob<string>('../../../assets/icons/*/*.webp', {
    eager: true,
    import: 'default',
    query: '?url',
});

export const preloadedIconImages: { [url: string]: HTMLImageElement } = {};

export const HEAL_ICON = iconUrl('cards', 'heal');

export function preloadIcons() {
    const urls = Object.values(ICON_URLS);
    const loading = urls.map(preloadIcon);

    return Promise.all(loading);
}

export function unitIcon(id: SquadUnitId) {
    return iconUrl('units', id);
}

export function perkIcon(unit: SquadUnitId, perk: UnitPerk) {
    return iconUrl('items', `${unit}_${perk}`);
}

export function globalUpgradeIcon(id: GlobalUpgradeId) {
    return iconUrl('globals', id);
}

function iconUrl(group: string, id: string) {
    return ICON_URLS[`../../../assets/icons/${group}/${id}.webp`]!;
}

function preloadIcon(url: string) {
    const image = new Image();
    image.src = url;
    preloadedIconImages[url] = image;

    return image.decode();
}
