import type { SoundId } from './sfx';
import type { EnemyId } from '../rulebook/enemies';
import type { SquadUnitId } from '../rulebook/squad';

export const ENEMY_DEATH_SOUNDS: { [Key in EnemyId]: SoundId } = {
    ghoul: 'ghoulDeath',
    peon: 'peonDeath',
    grunt: 'gruntDeath',
    raider: 'raiderDeath',
    tauren: 'taurenDeath',
    abomination: 'abominationDeath',
    frost_wyrm: 'frostWyrmDeath',
    gryphon: 'gryphonRiderDeath',
    ranger: 'archerDeath',
    skeleton: 'skeletonDeath',
    skeleton_archer: 'skeletonDeath',
    crypt_fiend: 'spiderDeath',
    gargoyle: 'gargoyleDeath',
    headhunter: 'headhunterDeath',
    kodo: 'kodoDeath',
    wyvern_rider: 'wyvernRiderDeath',
    gnoll: 'gnollDeath',
    murloc: 'murlocDeath',
    centaur: 'centaurDeath',
    ogre: 'ogreDeath',
    satyr: 'satyrDeath',
    spider: 'spiderDeath',
    felhound: 'felhoundDeath',
    infernal: 'infernalDeath',
    doom_guard: 'doomGuardDeath',
    rock_golem: 'rockGolemDeath',
    myrmidon: 'myrmidonDeath',
    pit_lord: 'pitLordDeath',
    lich_king: 'lichKingDeath',
    demon_lord: 'demonLordDeath',
};

export const SQUAD_DEATH_SOUNDS: { [Key in SquadUnitId]: SoundId } = {
    footmen: 'footmanDeath',
    knights: 'knightDeath',
    taurens: 'taurenDeath',
    treants: 'entDeath',
    archers: 'archerDeath',
    huntresses: 'huntressDeath',
    griffins: 'gryphonRiderDeath',
    giants: 'mountainGiantDeath',
};
