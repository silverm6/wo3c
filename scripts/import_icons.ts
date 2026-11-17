import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { decodeBlp } from './blp';
import { openMpq } from './mpq';

const DEFAULT_INSTALL = 'C:/Games/Warcraft III';
const ARCHIVES = ['War3Patch.mpq', 'War3xlocal.mpq', 'War3x.mpq', 'War3.mpq'];
const BUTTONS = 'ReplaceableTextures\\CommandButtons\\';
const OUTPUT = 'assets/icons';

const ICONS: Record<string, Record<string, string>> = {
    units: {
        footmen: 'BTNFootman',
        knights: 'BTNKnight',
        taurens: 'BTNTauren',
        treants: 'BTNEnt',
        archers: 'BTNArcher',
        huntresses: 'BTNHuntress',
        griffins: 'BTNGryphonRider',
        giants: 'BTNMountainGiant',
    },
    perks: {
        damage: 'BTNClawsOfAttack',
        attackSpeed: 'BTNGlove',
        hp: 'BTNPeriapt',
        armor: 'BTNRingGreen',
        range: 'BTNTelescope',
        splash: 'BTNOrbOfFire',
    },
    globals: {
        drums: 'BTNDrum',
        janggo: 'BTNJanggo',
        horn: 'BTNLionHorn',
        bows: 'BTNImprovedBows',
        inferno: 'BTNInfernalStone',
        blade: 'BTNDaggerOfEscape',
        corruption: 'BTNOrbOfCorruption',
        tome: 'BTNTomeBrown',
        chimes: 'BTNBoneChimes',
        regeneration: 'BTNRingSkull',
        frost: 'BTNOrbOfFrost',
    },
    uniques: {
        footmen: 'BTNDefend',
        knights: 'BTNAnimalWarTraining',
        taurens: 'BTNSmash',
        treants: 'BTNNaturesBlessing',
        archers: 'BTNMarksmanship',
        huntresses: 'BTNUpgradeMoonGlaive',
        griffins: 'BTNStormHammer',
        giants: 'BTNGrabTree',
    },
    cards: {
        heal: 'BTNHealingSalve',
    },
};

const install = process.argv[2] ?? DEFAULT_INSTALL;
const archives = ARCHIVES.map((name) => openMpq(join(install, name)));
const missing: string[] = [];

for (const [group, icons] of Object.entries(ICONS)) {
    for (const [id, button] of Object.entries(icons)) {
        const name = `${BUTTONS}${button}.blp`;
        const blp = archives.map((archive) => archive.extract(name)).find((found) => found !== undefined);
        if (!blp) {
            missing.push(`${group}/${id}: ${name}`);
            continue;
        }

        const target = join(OUTPUT, group, `${id}.png`);
        mkdirSync(dirname(target), { recursive: true });
        await (await decodeBlp(blp)).removeAlpha().png().toFile(target);
        console.log(`${target} <- ${button}`);
    }
}

for (const archive of archives) {
    archive.close();
}

if (missing.length > 0) {
    console.error(`Not found:\n${missing.join('\n')}`);
    process.exitCode = 1;
}
