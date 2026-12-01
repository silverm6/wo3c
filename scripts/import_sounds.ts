import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { openMpq } from './mpq';

const DEFAULT_INSTALL = 'C:/Games/Warcraft III';
const ARCHIVES = ['War3Patch.mpq', 'War3xlocal.mpq', 'War3x.mpq', 'War3.mpq'];
const OUTPUT = 'assets/sfx';

function takes(name: string) {
    return [1, 2, 3].map((take) => `${name}${take}.wav`);
}

const SOUNDS: Record<string, string[]> = {
    bladeHit: takes('Sound/Units/Combat/MetalMediumSliceFlesh'),
    axeHit: takes('Sound/Units/Combat/MetalMediumChopFlesh'),
    clubHit: takes('Sound/Units/Combat/WoodHeavyBashFlesh'),
    clawHit: takes('Sound/Units/Combat/MetalLightChopFlesh'),
    arrowShot: ['Abilities/Weapons/Arrow/ArrowAttack1.wav'],
    arrowHit: ['Abilities/Weapons/Arrow/ArrowImpact.wav'],
    glaiveShot: ['Abilities/Weapons/SentinelMissile/HuntressMissileLaunch.wav'],
    hammerShot: takes('Abilities/Weapons/GryphonRiderMissile/GryphonRiderMissileLaunch'),
    hammerHit: takes('Sound/Units/Combat/MetalHeavyBashFlesh'),
    boulderShot: takes('Abilities/Weapons/AncientProtectorMissile/AncientProtectorMissileLaunch'),
    boulderHit: takes('Abilities/Weapons/AncientProtectorMissile/AncientProtectorMissileHit'),
    frostHit: takes('Abilities/Weapons/LichMissile/LichMissileHit'),
    crit: takes('Sound/Units/Combat/MetalHeavySliceFlesh'),
    ghoulDeath: ['Units/Undead/Ghoul/GhoulDeath.wav'],
    peonDeath: ['Units/Orc/Peon/PeonDeath.wav'],
    gruntDeath: ['Units/Orc/Grunt/GruntDeath.wav'],
    raiderDeath: ['Units/Orc/Wolfrider/RaiderDeath.wav'],
    taurenDeath: ['Units/Orc/Tauren/TaurenDeath1.wav'],
    abominationDeath: ['Units/Undead/Abomination/AbominationDeath1.wav'],
    frostWyrmDeath: ['Units/Creeps/AzureDragon/DragonDeath1.wav'],
    gryphonRiderDeath: ['Units/Human/GryphonRider/GryphonRiderDeath1.wav'],
    archerDeath: ['Units/NightElf/Archer/ArcherDeath1.wav'],
    pitLordDeath: ['Units/Demon/DoomGuard/DoomGuardDeath1.wav'],
    lichKingDeath: ['Units/Undead/HeroDeathKnight/HeroDeathKnightDeath.wav'],
    demonLordDeath: ['Units/Undead/HeroDreadLord/HeroDreadLordDeath.wav'],
    skeletonDeath: ['Units/Undead/Skeleton/SkeletonDeath1.wav'],
    gargoyleDeath: ['Units/Undead/Gargoyle/GargoyleDeath1.wav'],
    headhunterDeath: ['Units/Orc/HeadHunter/HeadHunterDeath.wav'],
    kodoDeath: ['Units/Orc/KotoBeast/KodoBeastDeath.wav'],
    wyvernRiderDeath: ['Units/Orc/WyvernRider/WyvernRiderDeath.wav'],
    gnollDeath: ['Units/Creeps/Gnoll/GnollDeath.wav'],
    murlocDeath: ['Units/Creeps/Murloc/MurlocDeath.wav'],
    centaurDeath: ['Units/Creeps/Centaur/CentaurDeath.wav'],
    ogreDeath: ['Units/Creeps/Ogre/OgreDeath1.wav'],
    satyrDeath: ['Units/Creeps/Satyr/SatyrDeath1.wav'],
    spiderDeath: ['Units/Creeps/Spider/SpiderDeath1.wav'],
    felhoundDeath: ['Units/Demon/Felhound/FelhoundDeath1.wav'],
    infernalDeath: ['Units/Demon/Infernal/InfernalDeath.wav'],
    doomGuardDeath: ['Units/Demon/DoomGuard/DoomGuardDeath1.wav'],
    rockGolemDeath: ['Units/Creeps/RockGolem/RockGolemDeath1.wav'],
    myrmidonDeath: ['Units/Naga/NagaMyrmidon/MyrmidonDeath1.wav'],
    footmanDeath: ['Units/Human/Footman/FootmanDeath.wav'],
    knightDeath: ['Units/Human/Knight/KnightDeath.wav'],
    entDeath: ['Units/Creeps/CorruptedEnt/EntDeath1.wav'],
    huntressDeath: ['Units/NightElf/Huntress/SentinelDeath1.wav'],
    mountainGiantDeath: ['Units/NightElf/MountainGiant/MountainGiantDeath1.wav'],
    pickup: ['Abilities/Spells/Items/ResourceItems/ReceiveGold.wav'],
    chest: ['Sound/Interface/ItemReceived.wav'],
    levelUp: ['Abilities/Spells/Other/Levelup/Levelupcaster.wav'],
    gate: ['Sound/Interface/Rescue.wav'],
    defeat: ['Sound/Interface/QuestFailed.wav'],
};

const install = process.argv[2] ?? DEFAULT_INSTALL;
const archives = ARCHIVES.map((name) => openMpq(join(install, name)));
const missing: string[] = [];
mkdirSync(OUTPUT, { recursive: true });

for (const [id, names] of Object.entries(SOUNDS)) {
    names.forEach((name, index) => {
        const path = name.replaceAll('/', '\\');
        const wav = archives.map((archive) => archive.extract(path)).find((found) => found !== undefined);
        if (!wav) {
            missing.push(`${id}: ${path}`);
            return;
        }

        const target = join(OUTPUT, `${id}_${index + 1}.wav`);
        writeFileSync(target, wav);
        console.log(`${target} <- ${path} (${wav.length} bytes)`);
    });
}

for (const archive of archives) {
    archive.close();
}

if (missing.length > 0) {
    console.error(`Not found:\n${missing.join('\n')}`);
    process.exitCode = 1;
}
