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
    let count = 0;

    mesh.alwaysSelectAsActiveMesh = true;
    mesh.doNotSyncBoundingInfo = true;
    grow(START_CAPACITY);

    function grow(size: number) {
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
        count = 0;
    }

    function add(
        x: number,
        y: number,
        z: number,
        scaleX: number,
        scaleY: number,
        scaleZ: number,
        color: Color3,
        alpha = 1,
    ) {
        if (count === capacity) {
            grow(capacity * 2);
        }

        const matrix = count * MATRIX_SIZE;
        matrices[matrix] = scaleX;
        matrices[matrix + 2] = 0;
        matrices[matrix + 8] = 0;
        matrices[matrix + 5] = scaleY * cos;
        matrices[matrix + 6] = scaleY * sin;
        matrices[matrix + 9] = -scaleZ * sin;
        matrices[matrix + 10] = scaleZ * cos;
        matrices[matrix + 12] = x;
        matrices[matrix + 13] = y;
        matrices[matrix + 14] = z;
        matrices[matrix + 15] = 1;

        const tint = count * COLOR_SIZE;
        colors[tint] = color.r;
        colors[tint + 1] = color.g;
        colors[tint + 2] = color.b;
        colors[tint + 3] = alpha;

        count++;
    }

    function addTurned(
        x: number,
        y: number,
        z: number,
        scaleX: number,
        scaleY: number,
        scaleZ: number,
        forwardX: number,
        forwardZ: number,
        color: Color3,
        alpha = 1,
    ) {
        add(x, y, z, 0, scaleY, 0, color, alpha);
        const matrix = (count - 1) * MATRIX_SIZE;
        matrices[matrix] = forwardZ * scaleX;
        matrices[matrix + 2] = -forwardX * scaleX;
        matrices[matrix + 8] = forwardX * scaleZ;
        matrices[matrix + 10] = forwardZ * scaleZ;
    }

    function flush() {
        mesh.setEnabled(count > 0);
        mesh.thinInstanceCount = count;
        mesh.thinInstanceBufferUpdated('matrix');
        mesh.thinInstanceBufferUpdated('color');
        if (count > 0) {
            mesh.thinInstanceRefreshBoundingInfo();
        }
    }

    return { clear, add, addTurned, flush };
}

export type InstanceBatch = ReturnType<typeof createInstanceBatch>;
