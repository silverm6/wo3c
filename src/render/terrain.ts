import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { Scene } from '@babylonjs/core/scene';
import atlas from '../../assets/terrain/atlas.json';
// TODO: the tiles in assets/terrain are Warcraft III terrain textures, pulled from a local install by
// `pnpm terrain` as placeholders. Replace them with original art before the game is shared.
import atlasUrl from '../../assets/terrain/atlas.webp?url';

export type TileId = keyof typeof atlas.tiles;

export interface TerrainOptions {
    name: string;
    columns: number;
    rows: number;
    tileSize: number;
    seed: number;
    brightness: Partial<Record<TileId, number>>;
    tileAt: (x: number, z: number) => TileId;
}

const LAYERS = Object.keys(atlas.tiles) as TileId[];
const SHEET_COLUMNS = 4;
const FULL_MASK = 15;
const PLAIN_CELLS = [0, FULL_MASK];
const FIRST_EXTENDED_CELL = 16;
const EXTENDED_CELLS = 16;
const DECORATED_SHARE = 0.2;
const DETAIL_SCALE = 2.7;
const DETAIL_WEIGHT = 0.35;
const TOP_LEFT = 8;
const TOP_RIGHT = 4;
const BOTTOM_LEFT = 2;
const BOTTOM_RIGHT = 1;
const QUAD_CORNERS = [0, 2, 1, 0, 3, 2];
const ANISOTROPY = 8;

export const TERRAIN_ALPHA_INDEX = 0;

export function hashNoise(x: number, z: number, seed: number) {
    let hash = Math.imul(x, 0x27d4eb2d) ^ Math.imul(z, 0x165667b1) ^ Math.imul(seed, 0x9e3779b1);
    hash = Math.imul(hash ^ (hash >>> 15), 0x85ebca6b);
    hash = Math.imul(hash ^ (hash >>> 13), 0xc2b2ae35);

    return ((hash ^ (hash >>> 16)) >>> 0) / 0x100000000;
}

export function patchNoise(x: number, z: number, seed: number) {
    const detail = valueNoise(x * DETAIL_SCALE, z * DETAIL_SCALE, seed + 1);

    return mix(valueNoise(x, z, seed), detail, DETAIL_WEIGHT);
}

function valueNoise(x: number, z: number, seed: number) {
    const cellX = Math.floor(x);
    const cellZ = Math.floor(z);
    const blendX = smooth(x - cellX);
    const blendZ = smooth(z - cellZ);
    const near = mix(hashNoise(cellX, cellZ, seed), hashNoise(cellX + 1, cellZ, seed), blendX);
    const far = mix(hashNoise(cellX, cellZ + 1, seed), hashNoise(cellX + 1, cellZ + 1, seed), blendX);

    return mix(near, far, blendZ);
}

function smooth(value: number) {
    return value * value * (3 - 2 * value);
}

function mix(from: number, to: number, amount: number) {
    return from + (to - from) * amount;
}

export function createTerrain(scene: Scene, options: TerrainOptions) {
    const { name, columns, rows, tileSize, seed, brightness, tileAt } = options;
    const left = (-columns * tileSize) / 2;
    const near = (-rows * tileSize) / 2;
    const stride = columns + 1;
    const corners = new Uint8Array(stride * (rows + 1));
    for (let row = 0; row <= rows; row++) {
        for (let column = 0; column <= columns; column++) {
            corners[row * stride + column] = LAYERS.indexOf(tileAt(left + column * tileSize, near + row * tileSize));
        }
    }

    const positions: number[] = [];
    const normals: number[] = [];
    const uvs: number[] = [];
    const colors: number[] = [];
    const indices: number[] = [];

    function addQuad(column: number, row: number, layer: number, cell: number) {
        const tile = LAYERS[layer]!;
        const sheetColumn = cell < FIRST_EXTENDED_CELL ? cell % SHEET_COLUMNS : SHEET_COLUMNS + (cell % SHEET_COLUMNS);
        const sheetRow = atlas.tiles[tile].row + (Math.floor(cell / SHEET_COLUMNS) % SHEET_COLUMNS);
        const uLeft = (sheetColumn * atlas.pitch + atlas.gutter) / atlas.width;
        const uRight = uLeft + atlas.cell / atlas.width;
        const vTop = 1 - (sheetRow * atlas.pitch + atlas.gutter) / atlas.height;
        const vBottom = vTop - atlas.cell / atlas.height;
        const x = left + column * tileSize;
        const z = near + row * tileSize;
        const shade = brightness[tile] ?? 1;
        const first = positions.length / 3;

        positions.push(x, 0, z, x, 0, z + tileSize, x + tileSize, 0, z + tileSize, x + tileSize, 0, z);
        uvs.push(uLeft, vBottom, uLeft, vTop, uRight, vTop, uRight, vBottom);
        for (let corner = 0; corner < 4; corner++) {
            normals.push(0, 1, 0);
            colors.push(shade, shade, shade, 1);
        }

        for (const corner of QUAD_CORNERS) {
            indices.push(first + corner);
        }
    }

    function variation(column: number, row: number, layer: number) {
        const roll = hashNoise(column, row, seed);
        const pick = hashNoise(column, row, seed + 1);
        if (atlas.tiles[LAYERS[layer]!].extended && roll < DECORATED_SHARE) {
            return FIRST_EXTENDED_CELL + Math.floor(pick * EXTENDED_CELLS);
        }

        return PLAIN_CELLS[Math.floor(pick * PLAIN_CELLS.length)]!;
    }

    for (let row = 0; row < rows; row++) {
        for (let column = 0; column < columns; column++) {
            const bottomLeft = corners[row * stride + column]!;
            const bottomRight = corners[row * stride + column + 1]!;
            const topLeft = corners[(row + 1) * stride + column]!;
            const topRight = corners[(row + 1) * stride + column + 1]!;
            const base = Math.min(bottomLeft, bottomRight, topLeft, topRight);
            addQuad(column, row, base, variation(column, row, base));

            for (let layer = base + 1; layer < LAYERS.length; layer++) {
                const mask =
                    (topLeft === layer ? TOP_LEFT : 0) |
                    (topRight === layer ? TOP_RIGHT : 0) |
                    (bottomLeft === layer ? BOTTOM_LEFT : 0) |
                    (bottomRight === layer ? BOTTOM_RIGHT : 0);
                if (mask !== 0) {
                    addQuad(column, row, layer, mask);
                }
            }
        }
    }

    const data = new VertexData();
    data.positions = positions;
    data.normals = normals;
    data.uvs = uvs;
    data.colors = colors;
    data.indices = indices;

    const texture = new Texture(atlasUrl, scene);
    texture.hasAlpha = true;
    texture.anisotropicFilteringLevel = ANISOTROPY;
    texture.wrapU = Texture.CLAMP_ADDRESSMODE;
    texture.wrapV = Texture.CLAMP_ADDRESSMODE;

    const material = new StandardMaterial(name, scene);
    material.diffuseTexture = texture;
    material.useAlphaFromDiffuseTexture = true;
    material.specularColor = Color3.Black();

    const mesh = new Mesh(name, scene);
    data.applyToMesh(mesh);
    mesh.material = material;
    mesh.alphaIndex = TERRAIN_ALPHA_INDEX;
    mesh.isPickable = false;
    mesh.freezeWorldMatrix();

    function dispose() {
        mesh.dispose();
        material.dispose();
        texture.dispose();
    }

    return { setEnabled: (enabled: boolean) => mesh.setEnabled(enabled), dispose };
}
