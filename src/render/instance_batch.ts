import type { Color3 } from '@babylonjs/core/Maths/math.color';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { createInstanceBuffers, MATRIX_SIZE, VECTOR_SIZE } from './instance_buffers';

export type InstanceBatch = ReturnType<typeof createInstanceBatch>;

export function createInstanceBatch(mesh: Mesh, tilt = 0) {
    const tiltCos = Math.cos(tilt);
    const tiltSin = Math.sin(tilt);
    const buffers = createInstanceBuffers(mesh, ['color']);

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
        const instance = buffers.addInstance();
        writeInstanceMatrix(
            buffers.matrices,
            instance * MATRIX_SIZE,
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

        const colors = buffers.vectors[0]!;
        const colorOffset = instance * VECTOR_SIZE;
        colors[colorOffset] = color.r;
        colors[colorOffset + 1] = color.g;
        colors[colorOffset + 2] = color.b;
        colors[colorOffset + 3] = opacity;
    }

    function flush() {
        buffers.flush();
        if (buffers.count > 0) {
            mesh.thinInstanceRefreshBoundingInfo();
        }
    }

    return { clear: buffers.clear, add, flush };
}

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
