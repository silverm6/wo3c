import type { SquadUnitId } from '@/rulebook/squad';
import type { GlobalId, UnitPerk } from '@/rulebook/upgrades';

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

export function preloadIcons() {
    return Promise.all(
        Object.values(files).map((url) => {
            const image = new Image();
            image.src = url;
            preloaded.set(url, image);

            return image.decode().catch(() => undefined);
        }),
    );
}

export const unitIcon = (id: SquadUnitId) => icon('units', id);
export const uniqueIcon = (id: SquadUnitId) => icon('uniques', id);
export const itemIcon = (unit: SquadUnitId, perk: UnitPerk) => icon('items', `${unit}_${perk}`);
export const globalIcon = (id: GlobalId) => icon('globals', id);
export const HEAL_ICON = icon('cards', 'heal');
