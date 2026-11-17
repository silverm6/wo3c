import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import MdlxModel from 'mdx-m3-viewer/dist/cjs/parsers/mdlx/model';
import { decodeBlp } from './blp';
import { openMpq } from './mpq';

interface Missile {
    model: string;
    geoset: number;
    texture: string;
    flat?: boolean;
    cutout?: boolean;
}

const DEFAULT_INSTALL = 'C:/Games/Warcraft III';
const ARCHIVES = ['War3Patch.mpq', 'War3xlocal.mpq', 'War3x.mpq', 'War3.mpq'];
const OUTPUT = 'assets/missiles';
const TEAM_COLOR = '#b01a1a';
const PRECISION = 1e4;
const MAX_TEXTURE = 256;

const MISSILES: Record<string, Missile> = {
    arrow: {
        model: 'Abilities/Weapons/Arrow/ArrowMissile.mdx',
        geoset: 0,
        texture: 'Textures/ArrowMissile.blp',
        flat: true,
        cutout: true,
    },
    glaive: {
        model: 'Abilities/Weapons/SentinelMissile/SentinelMissile.mdx',
        geoset: 0,
        texture: 'Textures/Sentinel.blp',
    },
    hammer: {
        model: 'Abilities/Weapons/GryphonRiderMissile/GryphonRiderMissile.mdx',
        geoset: 0,
        texture: 'Abilities/Weapons/GryphonRiderMissile/Griffon.blp',
    },
    boulder: {
        model: 'Abilities/Weapons/AncientProtectorMissile/AncientProtectorMissile.mdx',
        geoset: 0,
        texture: 'Textures/db-rock.blp',
    },
    frost: { model: 'Abilities/Weapons/LichMissile/LichMissile.mdx', geoset: 1, texture: 'Textures/Ice.blp' },
};

const Model = (MdlxModel as unknown as { default?: typeof MdlxModel }).default ?? MdlxModel;
const install = process.argv[2] ?? DEFAULT_INSTALL;
const archives = ARCHIVES.map((name) => openMpq(join(install, name)));
mkdirSync(OUTPUT, { recursive: true });

function extract(name: string) {
    const path = name.replaceAll('/', '\\');
    const found = archives.map((archive) => archive.extract(path)).find((data) => data !== undefined);
    if (!found) {
        throw new Error(`Not found: ${name}`);
    }

    return found;
}

function round(value: number) {
    return Math.round(value * PRECISION) / PRECISION;
}

for (const [id, missile] of Object.entries(MISSILES)) {
    const model = new Model();
    model.load(new Uint8Array(extract(missile.model)).buffer);
    const geoset = model.geosets[missile.geoset]!;
    const points: [number, number, number][] = [];
    for (let index = 0; index < geoset.vertices.length; index += 3) {
        const forward = geoset.vertices[index]!;
        const left = geoset.vertices[index + 1]!;
        const up = geoset.vertices[index + 2]!;
        points.push(missile.flat ? [up, left, forward] : [-left, up, forward]);
    }

    const low = [0, 1, 2].map((axis) => Math.min(...points.map((point) => point[axis]!)));
    const high = [0, 1, 2].map((axis) => Math.max(...points.map((point) => point[axis]!)));
    const size = Math.max(...high.map((value, axis) => value - low[axis]!));
    const positions = points.flatMap((point) =>
        point.map((value, axis) => round((value - (low[axis]! + high[axis]!) / 2) / size)),
    );
    const uvs = [...geoset.uvSets[0]!].map((value, index) => round(index % 2 === 0 ? value : 1 - value));

    writeFileSync(join(OUTPUT, `${id}.json`), `${JSON.stringify({ positions, uvs, indices: [...geoset.faces] })}\n`);
    const image = await decodeBlp(extract(missile.texture));
    const texture = missile.cutout ? image : image.flatten({ background: TEAM_COLOR });
    await texture
        .resize({ width: MAX_TEXTURE, withoutEnlargement: true })
        .png()
        .toFile(join(OUTPUT, `${id}.png`));
    console.log(`${id}: ${points.length} vertices, ${geoset.faces.length / 3} faces <- ${missile.model}`);
}

for (const archive of archives) {
    archive.close();
}
