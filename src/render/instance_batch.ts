import type { Color3 } from '@babylonjs/core/Maths/math.color';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import '@babylonjs/core/Meshes/thinInstanceMesh';

const MATRIX_SIZE = 16;
const COLOR_SIZE = 4;
const START_CAPACITY = 64;

export function createInstanceBatch(mesh: Mesh, tilt = 0) {
    const cos = Math.cos(tilt);
    const sin = Math.sin(tilt);
    let capacity = 0;
    let matrices = new Float32Array(0);
    let colors = new Float32Array(0);
    let instanceCount = 0;

    mesh.alwaysSelectAsActiveMesh = true;
    mesh.doNotSyncBoundingInfo = true;
    growTo(START_CAPACITY);

    function growTo(size: number) {
        const grownMatrices = new Float32Array(size * MATRIX_SIZE);
        const grownColors = new Float32Array(size * COLOR_SIZE);
        grownMatrices.set(matrices);
        grownColors.set(colors);
        matrices = grownMatrices;
        colors = grownColors;
        capacity = size;
        mesh.thinInstanceSetBuffer('matrix', matrices, MATRIX_SIZE, false);
        mesh.thinInstanceSetBuffer('color', colors, COLOR_SIZE, false);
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
    ) {
        if (instanceCount === capacity) {
            growTo(capacity * 2);
        }

        const matrixOffset = instanceCount * MATRIX_SIZE;
        matrices[matrixOffset] = scaleX;
        matrices[matrixOffset + 2] = 0;
        matrices[matrixOffset + 8] = 0;
        matrices[matrixOffset + 5] = scaleY * cos;
        matrices[matrixOffset + 6] = scaleY * sin;
        matrices[matrixOffset + 9] = -scaleZ * sin;
        matrices[matrixOffset + 10] = scaleZ * cos;
        matrices[matrixOffset + 12] = x;
        matrices[matrixOffset + 13] = y;
        matrices[matrixOffset + 14] = z;
        matrices[matrixOffset + 15] = 1;

        const colorOffset = instanceCount * COLOR_SIZE;
        colors[colorOffset] = color.r;
        colors[colorOffset + 1] = color.g;
        colors[colorOffset + 2] = color.b;
        colors[colorOffset + 3] = opacity;

        instanceCount++;
    }

    function addFacing(
        x: number,
        y: number,
        z: number,
        scaleX: number,
        scaleY: number,
        scaleZ: number,
        forwardX: number,
        forwardZ: number,
        color: Color3,
        opacity = 1,
    ) {
        add(x, y, z, 0, scaleY, 0, color, opacity);
        const matrixOffset = (instanceCount - 1) * MATRIX_SIZE;
        matrices[matrixOffset] = forwardZ * scaleX;
        matrices[matrixOffset + 2] = -forwardX * scaleX;
        matrices[matrixOffset + 8] = forwardX * scaleZ;
        matrices[matrixOffset + 10] = forwardZ * scaleZ;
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

    return { clear, add, addFacing, flush };
}

export type InstanceBatch = ReturnType<typeof createInstanceBatch>;
