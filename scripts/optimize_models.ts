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
const files = (await readdir(SRC)).filter((f) => f.endsWith('.glb') && (only.length === 0 || only.includes(f)));
let before = 0;
let after = 0;

for (const file of files) {
    const doc = await io.read(join(SRC, file));
    await doc.transform(
        dedup(),
        prune({ keepLeaves: true, keepAttributes: true }),
        resample(),
        textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [MAX_TEXTURE, MAX_TEXTURE] }),
    );
    await io.write(join(OUT, file), doc);
    const a = (await stat(join(SRC, file))).size;
    const b = (await stat(join(OUT, file))).size;
    before += a;
    after += b;
    console.log(`${file.padEnd(24)} ${kb(a).padStart(8)} -> ${kb(b).padStart(8)}`);
}

console.log(`\n${files.length} models: ${kb(before)} -> ${kb(after)}`);

function kb(n: number) {
    return `${(n / 1024).toFixed(0)} KB`;
}
