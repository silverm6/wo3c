import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { lerp, smoothstep } from '../util/math';
import atlas from '../../assets/terrain/atlas.json';
import atlasUrl from '../../assets/terrain/atlas.webp?url';

export type TileId = keyof typeof atlas.tiles;

interface TerrainOptions {
    name: string;
    columns: number;
    rows: number;
    tileSize: number;
    seed: number;
    brightness: { [Key in TileId]?: number };
    tileAt: (x: number, z: number) => TileId;
    heightAt: (x: number, z: number) => number;
}

const TILE_LAYERS = Object.keys(atlas.tiles) as TileId[];
const SHEET_COLUMNS = 4;
const FULL_MASK = 15;
const PLAIN_CELLS = [0, FULL_MASK];
const FIRST_EXTENDED_CELL = 16;
const TILE_PATCH_SIZE = 6;
const ROUGH_DIRT_ABOVE = 0.57;
const ROCK_ABOVE = 0.66;
const GRASS_ABOVE = 0.45;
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

    const base = valueNoise(x, z, seed);

    return lerp(base, detail, DETAIL_WEIGHT);
}

export function tilePatch(x: number, z: number, seed: number) {
    return patchNoise(x / TILE_PATCH_SIZE, z / TILE_PATCH_SIZE, seed);
}

export function roadTile(patch: number): TileId {
    return patch > ROUGH_DIRT_ABOVE ? 'dirtRough' : 'dirt';
}

export function wildTile(patch: number): TileId {
    if (patch > ROCK_ABOVE) {
        return 'rock';
    }

    return patch > GRASS_ABOVE ? 'grass' : 'grassDark';
}

export function createTerrain(root: TransformNode, options: TerrainOptions) {
    const scene = root.getScene();
    const { name, columns, rows, tileSize, seed, brightness, tileAt, heightAt } = options;

    const minX = (-columns * tileSize) / 2;
    const minZ = (-rows * tileSize) / 2;
    const cornersPerRow = columns + 1;
    const cornerCount = cornersPerRow * (rows + 1);
    const cornerLayers = new Uint8Array(cornerCount);
    const cornerHeights = new Float32Array(cornerCount);

    for (let row = 0; row <= rows; row++) {
        for (let column = 0; column <= columns; column++) {
            const x = minX + column * tileSize;
            const z = minZ + row * tileSize;
            const tile = tileAt(x, z);
            cornerLayers[row * cornersPerRow + column] = TILE_LAYERS.indexOf(tile);
            cornerHeights[row * cornersPerRow + column] = heightAt(x, z);
        }
    }

    function cornerHeight(column: number, row: number) {
        const clampedColumn = Math.min(columns, Math.max(0, column));
        const clampedRow = Math.min(rows, Math.max(0, row));

        return cornerHeights[clampedRow * cornersPerRow + clampedColumn]!;
    }

    const cornerNormals = new Float32Array(cornerCount * 3);
    for (let row = 0; row <= rows; row++) {
        for (let column = 0; column <= columns; column++) {
            const slopeX = (cornerHeight(column + 1, row) - cornerHeight(column - 1, row)) / (2 * tileSize);
            const slopeZ = (cornerHeight(column, row + 1) - cornerHeight(column, row - 1)) / (2 * tileSize);
            const length = Math.hypot(slopeX, 1, slopeZ);
            const offset = (row * cornersPerRow + column) * 3;
            cornerNormals[offset] = -slopeX / length;
            cornerNormals[offset + 1] = 1 / length;
            cornerNormals[offset + 2] = -slopeZ / length;
        }
    }

    function surfaceHeightAt(x: number, z: number) {
        const gridX = Math.min(columns, Math.max(0, (x - minX) / tileSize));
        const gridZ = Math.min(rows, Math.max(0, (z - minZ) / tileSize));
        const column = Math.min(columns - 1, Math.floor(gridX));
        const row = Math.min(rows - 1, Math.floor(gridZ));
        const blendX = gridX - column;
        const blendZ = gridZ - row;

        const nearLeft = cornerHeight(column, row);
        const nearRight = cornerHeight(column + 1, row);
        const farLeft = cornerHeight(column, row + 1);
        const farRight = cornerHeight(column + 1, row + 1);

        const near = lerp(nearLeft, nearRight, blendX);
        const far = lerp(farLeft, farRight, blendX);

        return lerp(near, far, blendZ);
    }

    const positions: number[] = [];
    const normals: number[] = [];
    const uvs: number[] = [];
    const colors: number[] = [];
    const indices: number[] = [];

    function addQuad(column: number, row: number, layer: number, sheetCell: number) {
        const tile = TILE_LAYERS[layer]!;
        const sheetColumn =
            sheetCell < FIRST_EXTENDED_CELL ? sheetCell % SHEET_COLUMNS : SHEET_COLUMNS + (sheetCell % SHEET_COLUMNS);
        const sheetRow = atlas.tiles[tile].row + (Math.floor(sheetCell / SHEET_COLUMNS) % SHEET_COLUMNS);

        const uLeft = (sheetColumn * atlas.pitch + atlas.gutter) / atlas.width;
        const uRight = uLeft + atlas.cell / atlas.width;
        const vTop = 1 - (sheetRow * atlas.pitch + atlas.gutter) / atlas.height;
        const vBottom = vTop - atlas.cell / atlas.height;

        const tileBrightness = brightness[tile] ?? 1;
        const firstVertex = positions.length / 3;

        const corners = [
            { column, row },
            { column, row: row + 1 },
            { column: column + 1, row: row + 1 },
            { column: column + 1, row },
        ];
        for (const corner of corners) {
            const cornerIndex = corner.row * cornersPerRow + corner.column;
            positions.push(minX + corner.column * tileSize, cornerHeights[cornerIndex]!, minZ + corner.row * tileSize);
            normals.push(
                cornerNormals[cornerIndex * 3]!,
                cornerNormals[cornerIndex * 3 + 1]!,
                cornerNormals[cornerIndex * 3 + 2]!,
            );
            colors.push(tileBrightness, tileBrightness, tileBrightness, 1);
        }
        uvs.push(uLeft, vBottom, uLeft, vTop, uRight, vTop, uRight, vBottom);

        for (const corner of QUAD_CORNERS) {
            indices.push(firstVertex + corner);
        }
    }

    function baseSheetCell(column: number, row: number, layer: number) {
        const roll = hashNoise(column, row, seed);
        const cellRoll = hashNoise(column, row, seed + 1);
        if (atlas.tiles[TILE_LAYERS[layer]!].extended && roll < DECORATED_SHARE) {
            return FIRST_EXTENDED_CELL + Math.floor(cellRoll * EXTENDED_CELLS);
        }

        return PLAIN_CELLS[Math.floor(cellRoll * PLAIN_CELLS.length)]!;
    }

    for (let row = 0; row < rows; row++) {
        for (let column = 0; column < columns; column++) {
            const bottomLeft = cornerLayers[row * cornersPerRow + column]!;
            const bottomRight = cornerLayers[row * cornersPerRow + column + 1]!;
            const topLeft = cornerLayers[(row + 1) * cornersPerRow + column]!;
            const topRight = cornerLayers[(row + 1) * cornersPerRow + column + 1]!;

            const baseLayer = Math.min(bottomLeft, bottomRight, topLeft, topRight);
            const baseCell = baseSheetCell(column, row, baseLayer);
            addQuad(column, row, baseLayer, baseCell);

            for (let layer = baseLayer + 1; layer < TILE_LAYERS.length; layer++) {
                const cornerMask =
                    (topLeft === layer ? TOP_LEFT : 0) |
                    (topRight === layer ? TOP_RIGHT : 0) |
                    (bottomLeft === layer ? BOTTOM_LEFT : 0) |
                    (bottomRight === layer ? BOTTOM_RIGHT : 0);
                if (cornerMask !== 0) {
                    addQuad(column, row, layer, cornerMask);
                }
            }
        }
    }

    const vertexData = new VertexData();
    vertexData.positions = positions;
    vertexData.normals = normals;
    vertexData.uvs = uvs;
    vertexData.colors = colors;
    vertexData.indices = indices;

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
    vertexData.applyToMesh(mesh);
    mesh.material = material;
    mesh.alphaIndex = TERRAIN_ALPHA_INDEX;
    mesh.parent = root;
    mesh.freezeWorldMatrix();

    return { surfaceHeightAt };
}

function valueNoise(x: number, z: number, seed: number) {
    const cellX = Math.floor(x);
    const cellZ = Math.floor(z);
    const blendX = smoothstep(x - cellX);
    const blendZ = smoothstep(z - cellZ);

    const nearLeft = hashNoise(cellX, cellZ, seed);
    const nearRight = hashNoise(cellX + 1, cellZ, seed);
    const farLeft = hashNoise(cellX, cellZ + 1, seed);
    const farRight = hashNoise(cellX + 1, cellZ + 1, seed);

    const near = lerp(nearLeft, nearRight, blendX);
    const far = lerp(farLeft, farRight, blendX);

    return lerp(near, far, blendZ);
}
