import './stat_icon.css';
import type { StatId } from '../../rulebook/stats';

export type GlyphId = StatId | 'unique';

interface StatIconProps {
    glyph: GlyphId;
}

const SHIELD_PATH = 'M12 3 4.5 6v5.5c0 4.6 3.2 8 7.5 9.5 4.3-1.5 7.5-4.9 7.5-9.5V6z';

const GLYPH_PATHS: { [Key in GlyphId]: string } = {
    damage: 'M20 4 9.5 14.5M15 4h5v5M6.5 11.5l6 6M8 16l-4 4',
    attackSpeed: 'M13 2 4 14h7l-1 8 9-12h-7z',
    hp: 'M12 20.5s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.9c0 5.4-7.5 10-7.5 10z',
    armor: SHIELD_PATH,
    range: 'M4 20 20 4M13 4h7v7M4 20l1.5-6M4 20l6-1.5',
    splashRadius: 'M12 2l2.4 6.2L21 7l-4 5.4 4 5.6-6.6-1.2L12 23l-2.4-6.2L3 18l4-5.6L3 7l6.6 1.2z',
    critChance: 'M12 5a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM12 2v6M12 16v6M2 12h6M16 12h6',
    armorPierce: `${SHIELD_PATH}M13 7l-3 5h4l-3 5`,
    xp: 'M7 4h10l4 5-9 12L3 9zM3 9h18M10 4 8 9l4 12 4-12-2-5',
    lifesteal: 'M12 3c-3 4.5-6 7.6-6 11a6 6 0 0 0 12 0c0-3.4-3-6.5-6-11z',
    regenRate: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 8v8M8 12h8',
    slowOnHit: 'M12 2v20M3.3 7l17.4 10M20.7 7 3.3 17',
    chainChance: 'M2 12h4l3-6 4 12 3-6h6',
    thorns: `${SHIELD_PATH}M12 3V1M4.5 6 2.5 4M19.5 6l2-2`,
    deathBurst:
        'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 1v3M12 20v3M1 12h3M20 12h3M4.2 4.2l2.2 2.2M17.6 17.6l2.2 2.2M4.2 19.8l2.2-2.2M17.6 6.4l2.2-2.2',
    executeThreshold: 'M4 21 14 11M14 11c1.5-5 5-7.5 7-8-.5 3-3 6.5-7 8zM9 16l-2-2',
    multishotChance: 'M3 13 14 2M9 2h5v5M10 22 21 11M16 11h5v5',
    gates: 'M6 22V3M6 4h12l-3 4 3 4H6',
    frenzy: 'M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-5 3-6 0 3 1 4 2 4 0-4-1-7 1-10z',
    unique: 'M12 2l2.2 7.8L22 12l-7.8 2.2L12 22l-2.2-7.8L2 12l7.8-2.2z',
};

export function StatIcon(props: StatIconProps) {
    return (
        <svg class="stat-icon" viewBox="0 0 24 24" aria-hidden="true">
            <path d={GLYPH_PATHS[props.glyph]} />
        </svg>
    );
}
