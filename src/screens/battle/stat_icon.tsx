import './stat_icon.css';
import type { StatId } from '@/rulebook/stats';

export type GlyphId = StatId | 'heal';

interface StatIconProps {
    glyph: GlyphId;
}

const SHIELD = 'M12 3 4.5 6v5.5c0 4.6 3.2 8 7.5 9.5 4.3-1.5 7.5-4.9 7.5-9.5V6z';

const GLYPHS: Record<GlyphId, string> = {
    damage: 'M20 4 9.5 14.5M15 4h5v5M6.5 11.5l6 6M8 16l-4 4',
    attackSpeed: 'M13 2 4 14h7l-1 8 9-12h-7z',
    hp: 'M12 20.5s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.9c0 5.4-7.5 10-7.5 10z',
    armor: SHIELD,
    range: 'M4 20 20 4M13 4h7v7M4 20l1.5-6M4 20l6-1.5',
    splash: 'M12 2l2.4 6.2L21 7l-4 5.4 4 5.6-6.6-1.2L12 23l-2.4-6.2L3 18l4-5.6L3 7l6.6 1.2z',
    bounces: 'M3 17 8 7l5 10 5-10 3 6M21 8v5h-5',
    critChance: 'M12 5a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM12 2v6M12 16v6M2 12h6M16 12h6',
    armorPierce: `${SHIELD}M13 7l-3 5h4l-3 5`,
    pickup: 'M6 3v9a6 6 0 0 0 12 0V3h-4v9a2 2 0 0 1-4 0V3zM6 7h4M14 7h4',
    xp: 'M12 3l2.7 5.6 6.1.8-4.5 4.3 1.1 6.1L12 16.9 6.6 19.8l1.1-6.1L3.2 9.4l6.1-.8z',
    squadSpeed: 'M5 6l6 6-6 6M13 6l6 6-6 6',
    respawn: 'M20 12a8 8 0 1 1-2.3-5.6M20 4v5h-5',
    heal: 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z',
};

export function StatIcon(props: StatIconProps) {
    return (
        <svg class="stat-icon" viewBox="0 0 24 24" aria-hidden="true">
            <path d={GLYPHS[props.glyph]} />
        </svg>
    );
}
