import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import '@babylonjs/core/Meshes/thinInstanceMesh';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { writeInstanceMatrix } from './instance_batch';
import { MATRIX_SIZE } from './instance_buffers';
import propsUrl from '../../assets/props/props.glb?url';

export interface PropPlacement {
    prop: PropId;
    x: number;
    y: number;
    z: number;
    yaw: number;
    scale: number;
}

export type PropId = (typeof PROP_IDS)[number];

const PROP_IDS = [
    'tree0',
    'tree1',
    'tree2',
    'tree3',
    'tree4',
    'tree5',
    'rock0',
    'rock1',
    'rock2',
    'rock3',
    'rockChunks0',
    'rockChunks1',
    'rockChunks2',
    'grassTuft0',
    'grassTuft1',
    'grassTuft2',
    'grassTuft3',
] as const;

export async function createProps(root: TransformNode) {
    const scene = root.getScene();
    const container = await LoadAssetContainerAsync(propsUrl, scene);
    container.addAllToScene();

    const propMeshes: { prop: PropId; mesh: Mesh }[] = [];
    for (const prop of PROP_IDS) {
        const node =
            container.meshes.find((candidate) => candidate.name === prop) ??
            container.transformNodes.find((candidate) => candidate.name === prop);
        if (node === undefined) {
            throw new Error(`Prop ${prop} is missing from props.glb`);
        }

        const sources: Mesh[] = [];
        for (const candidate of node.getChildMeshes(false)) {
            if (candidate instanceof Mesh && candidate.getTotalVertices() > 0) {
                sources.push(candidate);
            }
        }
        if (node instanceof Mesh && node.getTotalVertices() > 0) {
            sources.push(node);
        }

        const mesh = Mesh.MergeMeshes(sources, true, true, undefined, false, true)!;
        mesh.name = `prop-${prop}`;
        mesh.parent = root;
        mesh.freezeWorldMatrix();
        propMeshes.push({ prop, mesh });
    }

    for (const node of container.rootNodes) {
        node.dispose(false, false);
    }

    function place(placements: PropPlacement[]) {
        for (const { prop, mesh } of propMeshes) {
            const propPlacements = placements.filter((placement) => placement.prop === prop);
            placeInstances(mesh, propPlacements);
        }
    }

    return { place };
}

function placeInstances(mesh: Mesh, placements: PropPlacement[]) {
    const matrices = new Float32Array(Math.max(1, placements.length) * MATRIX_SIZE);
    for (const [index, { x, y, z, yaw, scale }] of placements.entries()) {
        writeInstanceMatrix(matrices, index * MATRIX_SIZE, x, y, z, scale, scale, scale, Math.sin(yaw), Math.cos(yaw));
    }

    mesh.thinInstanceSetBuffer('matrix', matrices, MATRIX_SIZE, true);
    mesh.thinInstanceCount = placements.length;
    mesh.thinInstanceRefreshBoundingInfo();
}
