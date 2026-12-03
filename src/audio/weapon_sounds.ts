import type { SoundId } from './sfx';
import type { WeaponId } from '../rulebook/combat';

interface WeaponSounds {
    launch?: SoundId;
    impact: SoundId;
}

export const WEAPON_SOUNDS: { [Key in WeaponId]: WeaponSounds } = {
    blade: { impact: 'bladeHit' },
    axe: { impact: 'axeHit' },
    club: { impact: 'clubHit' },
    claw: { impact: 'clawHit' },
    arrow: { launch: 'arrowShot', impact: 'arrowHit' },
    glaive: { launch: 'glaiveShot', impact: 'bladeHit' },
    hammer: { launch: 'hammerShot', impact: 'hammerHit' },
    boulder: { launch: 'boulderShot', impact: 'boulderHit' },
    frost: { impact: 'frostHit' },
};
