import type { Color3 } from '@babylonjs/core/Maths/math.color';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import '@babylonjs/core/Meshes/thinInstanceMesh';

export type InstanceBatch = ReturnType<typeof createInstanceBatch>;

export const MATRIX_SIZE = 16;

// Writes where one copy of the mesh is drawn: its size along each axis, how far it leans back toward the camera, which
// way it faces on the ground, and its position.
export function writeInstanceMatrix(
    matrices: Float32Array,
    offset: number,
    x: number,
    y: number,
    z: number,
    scaleX: number,
    scaleY: number,
    scaleZ: number,
    facingX: number,
    facingZ: number,
    tiltCos = 1,
    tiltSin = 0,
) {
    matrices[offset] = scaleX * facingZ;
    matrices[offset + 2] = -scaleX * facingX;

    matrices[offset + 4] = scaleY * tiltSin * facingX;
    matrices[offset + 5] = scaleY * tiltCos;
    matrices[offset + 6] = scaleY * tiltSin * facingZ;

    matrices[offset + 8] = scaleZ * tiltCos * facingX;
    matrices[offset + 9] = -scaleZ * tiltSin;
    matrices[offset + 10] = scaleZ * tiltCos * facingZ;

    matrices[offset + 12] = x;
    matrices[offset + 13] = y;
    matrices[offset + 14] = z;
    matrices[offset + 15] = 1;
}

export function createInstanceBatch(mesh: Mesh, tilt = 0) {
    const colorSize = 4;
    const startCapacity = 64;

    const tiltCos = Math.cos(tilt);
    const tiltSin = Math.sin(tilt);
    let capacity = 0;
    let matrices = new Float32Array(0);
    let colors = new Float32Array(0);
    let instanceCount = 0;

    mesh.alwaysSelectAsActiveMesh = true;
    mesh.doNotSyncBoundingInfo = true;
    growTo(startCapacity);

    function growTo(size: number) {
        const grownMatrices = new Float32Array(size * MATRIX_SIZE);
        const grownColors = new Float32Array(size * colorSize);
        grownMatrices.set(matrices);
        grownColors.set(colors);

        matrices = grownMatrices;
        colors = grownColors;
        capacity = size;

        mesh.thinInstanceSetBuffer('matrix', matrices, MATRIX_SIZE, false);
        mesh.thinInstanceSetBuffer('color', colors, colorSize, false);
    }

    function clear() {
        instanceCount = 0;
    }

    function add(
        x: number,
        y: number,
        z: number,
        scaleX: number,
        scaleY: number,
        scaleZ: number,
        color: Color3,
        opacity = 1,
        facingX = 0,
        facingZ = 1,
    ) {
        if (instanceCount === capacity) {
            growTo(capacity * 2);
        }

        const matrixOffset = instanceCount * MATRIX_SIZE;
        writeInstanceMatrix(
            matrices,
            matrixOffset,
            x,
            y,
            z,
            scaleX,
            scaleY,
            scaleZ,
            facingX,
            facingZ,
            tiltCos,
            tiltSin,
        );

        const colorOffset = instanceCount * colorSize;
        colors[colorOffset] = color.r;
        colors[colorOffset + 1] = color.g;
        colors[colorOffset + 2] = color.b;
        colors[colorOffset + 3] = opacity;

        instanceCount++;
    }

    function flush() {
        mesh.setEnabled(instanceCount > 0);
        mesh.thinInstanceCount = instanceCount;
        mesh.thinInstanceBufferUpdated('matrix');
        mesh.thinInstanceBufferUpdated('color');
        if (instanceCount > 0) {
            mesh.thinInstanceRefreshBoundingInfo();
        }
    }

    return { clear, add, flush };
}
