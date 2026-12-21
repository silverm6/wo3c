import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import '@babylonjs/core/Meshes/thinInstanceMesh';

export const MATRIX_SIZE = 16;
export const VECTOR_SIZE = 4;

export function createInstanceBuffers(mesh: Mesh, vectorKinds: string[]) {
    const startCapacity = 64;

    let capacity = 0;
    let count = 0;
    let matrices = new Float32Array(0);
    let vectors = vectorKinds.map(() => new Float32Array(0));

    mesh.alwaysSelectAsActiveMesh = true;
    mesh.doNotSyncBoundingInfo = true;
    growTo(startCapacity);

    function clear() {
        count = 0;
    }

    function addInstance() {
        if (count === capacity) {
            growTo(capacity * 2);
        }

        return count++;
    }

    function growTo(size: number) {
        matrices = grownCopy(matrices, size * MATRIX_SIZE);
        vectors = vectors.map((values) => grownCopy(values, size * VECTOR_SIZE));
        capacity = size;

        mesh.thinInstanceSetBuffer('matrix', matrices, MATRIX_SIZE, false);
        vectorKinds.forEach((kind, index) => {
            mesh.thinInstanceSetBuffer(kind, vectors[index]!, VECTOR_SIZE, false);
        });
    }

    function flush() {
        mesh.setEnabled(count > 0);
        mesh.thinInstanceCount = count;
        if (count === 0) {
            return;
        }

        mesh.thinInstanceBufferUpdated('matrix');
        for (const kind of vectorKinds) {
            mesh.thinInstanceBufferUpdated(kind);
        }
    }

    return {
        get count() {
            return count;
        },
        get matrices() {
            return matrices;
        },
        get vectors() {
            return vectors;
        },
        clear,
        addInstance,
        flush,
    };
}

function grownCopy(values: Float32Array, length: number) {
    const grown = new Float32Array(length);
    grown.set(values);

    return grown;
}
