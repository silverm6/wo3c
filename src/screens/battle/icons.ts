import type { SquadUnitId } from '../../rulebook/squad';
import type { GlobalUpgradeId, UnitPerk } from '../../rulebook/upgrades';

const ICON_URLS = import.meta.glob<string>('../../../assets/icons/*/*.png', {
    eager: true,
    import: 'default',
    query: '?url',
});

const preloadedImages = new Map<string, HTMLImageElement>();

export const HEAL_ICON = iconUrl('cards', 'heal');

export function preloadedIconImage(url: string) {
    return preloadedImages.get(url)!;
}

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
    return ICON_URLS[`../../../assets/icons/${group}/${id}.png`]!;
}

function preloadIcon(url: string) {
    const image = new Image();
    image.src = url;
    preloadedImages.set(url, image);

    return image.decode();
}
