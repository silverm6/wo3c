import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { decodeBlp } from './blp';
import { openMpq } from './mpq';

const DEFAULT_INSTALL = 'C:/Games/Warcraft III';
const ARCHIVES = ['War3Patch.mpq', 'War3xlocal.mpq', 'War3x.mpq', 'War3.mpq'];
const OUTPUT = 'assets/terrain';
const TILESET = 'TerrainArt/LordaeronSummer/Lords_';
const CELL = 64;
const GUTTER = 16;
const PITCH = CELL + 2 * GUTTER;
const SHEET_ROWS = 4;
const SHEET_COLUMNS = 8;
const PLAIN_SHEET_WIDTH = 4 * CELL;
const OPAQUE = 255;
const ATLAS_QUALITY = 90;

const TILES: Record<string, string> = {
    dirt: 'Dirt',
    dirtRough: 'DirtRough',
    dirtGrass: 'DirtGrass',
    rock: 'Rock',
    grass: 'Grass',
    grassDark: 'GrassDark',
};

const install = process.argv[2] ?? DEFAULT_INSTALL;
const archives = ARCHIVES.map((name) => openMpq(join(install, name)));
const ids = Object.keys(TILES);
const width = SHEET_COLUMNS * PITCH;
const height = ids.length * SHEET_ROWS * PITCH;
const atlas = Buffer.alloc(width * height * 4);
const layout: Record<string, { row: number; extended: boolean }> = {};

function extract(name: string) {
    const path = name.replaceAll('/', '\\');
    const found = archives.map((archive) => archive.extract(path)).find((data) => data !== undefined);
    if (!found) {
        throw new Error(`Not found: ${name}`);
    }

    return found;
}

function fillTransparent(pixels: Buffer) {
    const sum = [0, 0, 0];
    let opaque = 0;
    for (let offset = 0; offset < pixels.length; offset += 4) {
        if (pixels[offset + 3] === OPAQUE) {
            sum[0]! += pixels[offset]!;
            sum[1]! += pixels[offset + 1]!;
            sum[2]! += pixels[offset + 2]!;
            opaque++;
        }
    }

    for (let offset = 0; offset < pixels.length; offset += 4) {
        if (pixels[offset + 3] === 0) {
            pixels[offset] = sum[0]! / opaque;
            pixels[offset + 1] = sum[1]! / opaque;
            pixels[offset + 2] = sum[2]! / opaque;
        }
    }
}

for (const [index, id] of ids.entries()) {
    const source = `${TILESET}${TILES[id]}.blp`;
    const { data, info } = await (await decodeBlp(extract(source))).raw().toBuffer({ resolveWithObject: true });
    fillTransparent(data);
    const columns = info.width / CELL;
    const row = index * SHEET_ROWS;
    layout[id] = { row, extended: info.width > PLAIN_SHEET_WIDTH };

    for (let cellRow = 0; cellRow < SHEET_ROWS; cellRow++) {
        for (let cellColumn = 0; cellColumn < columns; cellColumn++) {
            for (let y = 0; y < PITCH; y++) {
                for (let x = 0; x < PITCH; x++) {
                    const sourceX = cellColumn * CELL + ((x - GUTTER + CELL) % CELL);
                    const sourceY = cellRow * CELL + ((y - GUTTER + CELL) % CELL);
                    const from = (sourceY * info.width + sourceX) * 4;
                    const to = (((row + cellRow) * PITCH + y) * width + cellColumn * PITCH + x) * 4;
                    data.copy(atlas, to, from, from + 4);
                }
            }
        }
    }

    console.log(`${id} <- ${source} (${columns * SHEET_ROWS} cells)`);
}

for (const archive of archives) {
    archive.close();
}

mkdirSync(OUTPUT, { recursive: true });
await sharp(atlas, { raw: { width, height, channels: 4 } })
    .webp({ quality: ATLAS_QUALITY, alphaQuality: 100, effort: 6 })
    .toFile(join(OUTPUT, 'atlas.webp'));
writeFileSync(
    join(OUTPUT, 'atlas.json'),
    `${JSON.stringify({ width, height, cell: CELL, gutter: GUTTER, pitch: PITCH, tiles: layout }, null, 4)}\n`,
);
console.log(`${join(OUTPUT, 'atlas.webp')}: ${width}x${height}`);
