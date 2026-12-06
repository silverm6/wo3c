import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { linearInterpolation, smoothstep } from '../util/math';
import atlas from '../../assets/terrain/atlas.json';
import atlasUrl from '../../assets/terrain/atlas.webp?url';

export interface TerrainLayout {
    seed: number;
    tileAt: (x: number, z: number) => TileId;
    heightAt?: (x: number, z: number) => number;
}

interface TerrainOptions {
    name: string;
    columns: number;
    rows: number;
    tileSize: number;
    brightness: { [Key in TileId]?: number };
}

export type TileId = keyof typeof atlas.tiles;

export const TERRAIN_ALPHA_INDEX = 0;

// Returns a random-looking number in [0, 1) that is always the same for the same (x, z, seed).
// Unlike Math.random() it is repeatable and can be looked up by position, so a grid cell gets
// the same roll every time and neighbouring cells get unrelated ones. This is a standard
// game-dev technique (see Squirrel Eiserloh, "Noise-Based RNG", GDC 2017).
// The hex constants are well-known mixing numbers from Knuth's multiplicative hashing,
// xxHash and MurmurHash3: big odd numbers with scrambled bits, picked because they test well.
// The multiply / shift / xor steps spread every input bit across every output bit.
// Treat it as a black box: changing any constant reshuffles all terrain and props.
export function hashNoise(x: number, z: number, seed: number) {
    let hash = Math.imul(x, 0x27d4eb2d) ^ Math.imul(z, 0x165667b1) ^ Math.imul(seed, 0x9e3779b1);
    hash = Math.imul(hash ^ (hash >>> 15), 0x85ebca6b);
    hash = Math.imul(hash ^ (hash >>> 13), 0xc2b2ae35);

    return ((hash ^ (hash >>> 16)) >>> 0) / 2 ** 32;
}

// Smooth random values that change gradually across the map, with some finer detail mixed in.
export function patchNoise(x: number, z: number, seed: number) {
    const detailScale = 2.7;
    const detailWeight = 0.35;

    const detail = valueNoise(x * detailScale, z * detailScale, seed + 1);

    const base = valueNoise(x, z, seed);

    return linearInterpolation(base, detail, detailWeight);
}

export function tilePatch(x: number, z: number, seed: number) {
    const tilePatchSize = 6;

    return patchNoise(x / tilePatchSize, z / tilePatchSize, seed);
}

export function roadTile(patch: number): TileId {
    const roughDirtAbove = 0.57;

    return patch > roughDirtAbove ? 'dirtRough' : 'dirt';
}

export function wildTile(patch: number): TileId {
    const rockAbove = 0.66;
    const grassAbove = 0.45;

    if (patch > rockAbove) {
        return 'rock';
    }

    return patch > grassAbove ? 'grass' : 'grassDark';
}

export function createTerrain(root: TransformNode, options: TerrainOptions) {
    const tileLayers = Object.keys(atlas.tiles) as TileId[];
    const sheetColumns = 4;
    const fullMask = 15;
    const plainCells = [0, fullMask];
    const firstExtendedCell = 16;
    const extendedCells = 16;
    const decoratedShare = 0.2;
    const topLeftBit = 8;
    const topRightBit = 4;
    const bottomLeftBit = 2;
    const bottomRightBit = 1;
    const quadCorners = [0, 2, 1, 0, 3, 2];
    const anisotropy = 8;

    const scene = root.getScene();
    const { name, columns, rows, tileSize, brightness } = options;

    const minX = (-columns * tileSize) / 2;
    const minZ = (-rows * tileSize) / 2;
    const cornersPerRow = columns + 1;
    const cornerCount = cornersPerRow * (rows + 1);
    const cornerLayers = new Uint8Array(cornerCount);
    const cornerHeights = new Float32Array(cornerCount);
    const cornerNormals = new Float32Array(cornerCount * 3);

    const texture = new Texture(atlasUrl, scene);
    texture.hasAlpha = true;
    texture.anisotropicFilteringLevel = anisotropy;
    texture.wrapU = Texture.CLAMP_ADDRESSMODE;
    texture.wrapV = Texture.CLAMP_ADDRESSMODE;

    const material = new StandardMaterial(name, scene);
    material.diffuseTexture = texture;
    material.useAlphaFromDiffuseTexture = true;
    material.specularColor = Color3.Black();

    const mesh = new Mesh(name, scene);
    mesh.material = material;
    mesh.alphaIndex = TERRAIN_ALPHA_INDEX;
    mesh.parent = root;
    mesh.freezeWorldMatrix();

    function cornerHeight(column: number, row: number) {
        const clampedColumn = Math.min(columns, Math.max(0, column));
        const clampedRow = Math.min(rows, Math.max(0, row));

        return cornerHeights[clampedRow * cornersPerRow + clampedColumn]!;
    }

    // The ground height at any spot, blended from the heights of the four tile corners around it.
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

        const near = linearInterpolation(nearLeft, nearRight, blendX);
        const far = linearInterpolation(farLeft, farRight, blendX);

        return linearInterpolation(near, far, blendZ);
    }

    // Every tile corner gets a ground type and a height. Each tile is first drawn in the lowest ground type among its
    // corners; every other ground type at its corners is then drawn on top as a transition piece, shaped by which
    // corners have it.
    function generate({ seed, tileAt, heightAt }: TerrainLayout) {
        for (let row = 0; row <= rows; row++) {
            for (let column = 0; column <= columns; column++) {
                const x = minX + column * tileSize;
                const z = minZ + row * tileSize;
                const tile = tileAt(x, z);
                cornerLayers[row * cornersPerRow + column] = tileLayers.indexOf(tile);
                cornerHeights[row * cornersPerRow + column] = heightAt?.(x, z) ?? 0;
            }
        }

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

        const positions: number[] = [];
        const normals: number[] = [];
        const uvs: number[] = [];
        const colors: number[] = [];
        const indices: number[] = [];

        function addQuad(column: number, row: number, layer: number, sheetCell: number) {
            const tile = tileLayers[layer]!;
            const sheetColumn =
                sheetCell < firstExtendedCell ? sheetCell % sheetColumns : sheetColumns + (sheetCell % sheetColumns);
            const sheetRow = atlas.tiles[tile].row + (Math.floor(sheetCell / sheetColumns) % sheetColumns);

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
                positions.push(
                    minX + corner.column * tileSize,
                    cornerHeights[cornerIndex]!,
                    minZ + corner.row * tileSize,
                );
                normals.push(
                    cornerNormals[cornerIndex * 3]!,
                    cornerNormals[cornerIndex * 3 + 1]!,
                    cornerNormals[cornerIndex * 3 + 2]!,
                );
                colors.push(tileBrightness, tileBrightness, tileBrightness, 1);
            }
            uvs.push(uLeft, vBottom, uLeft, vTop, uRight, vTop, uRight, vBottom);

            for (const corner of quadCorners) {
                indices.push(firstVertex + corner);
            }
        }

        // For ground types that have decorated tiles, some tiles get a random decorated one; the rest get a plain one.
        function baseSheetCell(column: number, row: number, layer: number) {
            const roll = hashNoise(column, row, seed);
            const cellRoll = hashNoise(column, row, seed + 1);
            if (atlas.tiles[tileLayers[layer]!].extended && roll < decoratedShare) {
                return firstExtendedCell + Math.floor(cellRoll * extendedCells);
            }

            return plainCells[Math.floor(cellRoll * plainCells.length)]!;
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

                for (let layer = baseLayer + 1; layer < tileLayers.length; layer++) {
                    const cornerMask =
                        (topLeft === layer ? topLeftBit : 0) |
                        (topRight === layer ? topRightBit : 0) |
                        (bottomLeft === layer ? bottomLeftBit : 0) |
                        (bottomRight === layer ? bottomRightBit : 0);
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
        vertexData.applyToMesh(mesh);
    }

    return { generate, surfaceHeightAt };
}

// A random value at every whole-number spot on the map, blended smoothly in between.
function valueNoise(x: number, z: number, seed: number) {
    const cellX = Math.floor(x);
    const cellZ = Math.floor(z);
    const blendX = smoothstep(x - cellX);
    const blendZ = smoothstep(z - cellZ);

    const nearLeft = hashNoise(cellX, cellZ, seed);
    const nearRight = hashNoise(cellX + 1, cellZ, seed);
    const farLeft = hashNoise(cellX, cellZ + 1, seed);
    const farRight = hashNoise(cellX + 1, cellZ + 1, seed);

    const near = linearInterpolation(nearLeft, nearRight, blendX);
    const far = linearInterpolation(farLeft, farRight, blendX);

    return linearInterpolation(near, far, blendZ);
}
