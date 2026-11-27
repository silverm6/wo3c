import type { SoundId } from '@/audio/sfx';
import type { EnemyId } from '@/rulebook/enemies';
import type { SquadUnitId } from '@/rulebook/squad';

export const ENEMY_DEATH_SOUNDS: Record<EnemyId, SoundId> = {
    ghoul: 'ghoulDeath',
    peon: 'peonDeath',
    grunt: 'gruntDeath',
    raider: 'raiderDeath',
    tauren: 'taurenDeath',
    abomination: 'abominationDeath',
    frost_wyrm: 'frostWyrmDeath',
    gryphon: 'gryphonRiderDeath',
    ranger: 'archerDeath',
    pit_lord: 'pitLordDeath',
    lich_king: 'lichKingDeath',
    demon_lord: 'demonLordDeath',
};

export const SQUAD_DEATH_SOUNDS: Record<SquadUnitId, SoundId> = {
    footmen: 'footmanDeath',
    knights: 'knightDeath',
    taurens: 'taurenDeath',
    treants: 'entDeath',
    archers: 'archerDeath',
    huntresses: 'huntressDeath',
    griffins: 'gryphonRiderDeath',
    giants: 'mountainGiantDeath',
};
