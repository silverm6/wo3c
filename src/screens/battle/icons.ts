import type { SquadUnitId } from '../../rulebook/squad';
import type { GlobalUpgradeId, UnitPerk } from '../../rulebook/upgrades';

// TODO: these are Warcraft III icons pulled from a local install by `pnpm icons`, here only as placeholders.
// Replace every file in assets/icons with original art before the game is shared.
const files = import.meta.glob<string>('../../../assets/icons/*/*.png', {
    eager: true,
    import: 'default',
    query: '?url',
});

function icon(group: string, id: string) {
    return files[`../../../assets/icons/${group}/${id}.png`]!;
}

const preloaded = new Map<string, HTMLImageElement>();

export function iconImage(url: string) {
    return preloaded.get(url);
}

function preloadIcon(url: string) {
    const image = new Image();
    image.src = url;
    preloaded.set(url, image);

    return image.decode().catch(() => undefined);
}

export function preloadIcons() {
    const urls = Object.values(files);
    const loading = urls.map(preloadIcon);

    return Promise.all(loading);
}

export const unitIcon = (id: SquadUnitId) => icon('units', id);
export const uniqueIcon = (id: SquadUnitId) => icon('uniques', id);
export const perkIcon = (unit: SquadUnitId, perk: UnitPerk) => icon('items', `${unit}_${perk}`);
export const globalUpgradeIcon = (id: GlobalUpgradeId) => icon('globals', id);
export const HEAL_ICON = icon('cards', 'heal');
