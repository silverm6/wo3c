import type { SquadUnitId } from '../../rulebook/squad';
import type { GlobalUpgradeId, UnitPerk } from '../../rulebook/upgrades';

// TODO: these are Warcraft III icons pulled from a local install by `pnpm icons`, here only as placeholders.
// Replace every file in assets/icons with original art before the game is shared.
const ICON_URLS = import.meta.glob<string>('../../../assets/icons/*/*.png', {
    eager: true,
    import: 'default',
    query: '?url',
});

function iconUrl(group: string, id: string) {
    return ICON_URLS[`../../../assets/icons/${group}/${id}.png`]!;
}

const preloadedImages = new Map<string, HTMLImageElement>();

export function preloadedIconImage(url: string) {
    return preloadedImages.get(url);
}

function preloadIcon(url: string) {
    const image = new Image();
    image.src = url;
    preloadedImages.set(url, image);

    return image.decode().catch(() => undefined);
}

export function preloadIcons() {
    const urls = Object.values(ICON_URLS);
    const loading = urls.map(preloadIcon);

    return Promise.all(loading);
}

export const unitIcon = (id: SquadUnitId) => iconUrl('units', id);
export const uniqueIcon = (id: SquadUnitId) => iconUrl('uniques', id);
export const perkIcon = (unit: SquadUnitId, perk: UnitPerk) => iconUrl('items', `${unit}_${perk}`);
export const globalUpgradeIcon = (id: GlobalUpgradeId) => iconUrl('globals', id);
export const HEAL_ICON = iconUrl('cards', 'heal');
