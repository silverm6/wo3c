import { mkdir, readdir, stat } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, resample, textureCompress } from '@gltf-transform/functions';
import sharp from 'sharp';

const SRC = resolve('assets/units');
const OUT = resolve('public/units');
const MAX_TEXTURE = 1024;

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
await mkdir(OUT, { recursive: true });

const only = process.argv.slice(2).map((id) => `${id}.glb`);
const sourceFiles = await readdir(SRC);
const files = sourceFiles.filter((f) => f.endsWith('.glb') && (only.length === 0 || only.includes(f)));

const transforms = [
    dedup(),
    prune({ keepLeaves: true, keepAttributes: true }),
    resample(),
    textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [MAX_TEXTURE, MAX_TEXTURE] }),
];

let before = 0;
let after = 0;

for (const file of files) {
    const sourcePath = join(SRC, file);
    const outputPath = join(OUT, file);

    const doc = await io.read(sourcePath);
    await doc.transform(...transforms);
    await io.write(outputPath, doc);

    const sourceStats = await stat(sourcePath);
    const outputStats = await stat(outputPath);
    const a = sourceStats.size;
    const b = outputStats.size;
    before += a;
    after += b;
    console.log(`${file.padEnd(24)} ${kb(a).padStart(8)} -> ${kb(b).padStart(8)}`);
}

console.log(`\n${files.length} models: ${kb(before)} -> ${kb(after)}`);

function kb(n: number) {
    return `${(n / 1024).toFixed(0)} KB`;
}
