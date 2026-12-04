import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import '@babylonjs/core/Meshes/thinInstanceMesh';
import type { Scene } from '@babylonjs/core/scene';
// TODO: props.glb holds Warcraft III doodads, pulled from a local install by `pnpm props` as placeholders.
// Replace them with original art before the game is shared.
import propsUrl from '../../assets/props/props.glb?url';

export const PROP_IDS = [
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
    'skullPile0',
    'skullPile1',
    'ribBones0',
    'ribBones1',
    'weapons',
    'barricade0',
    'barricade1',
] as const;

export type PropId = (typeof PROP_IDS)[number];

export interface PropPlacement {
    prop: PropId;
    x: number;
    y: number;
    z: number;
    yaw: number;
    scale: number;
}

const MATRIX_SIZE = 16;

export async function createProps(scene: Scene, placements: PropPlacement[]) {
    const container = await LoadAssetContainerAsync(propsUrl, scene);
    container.addAllToScene();

    const meshes: Mesh[] = [];
    for (const prop of PROP_IDS) {
        const node =
            container.meshes.find((candidate) => candidate.name === prop) ??
            container.transformNodes.find((candidate) => candidate.name === prop);
        if (!node) {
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

        const propPlacements = placements.filter((placement) => placement.prop === prop);

        const mesh = Mesh.MergeMeshes(sources, true, true, undefined, false, true)!;
        mesh.name = `prop-${prop}`;
        mesh.isPickable = false;
        placeInstances(mesh, propPlacements);
        meshes.push(mesh);
    }

    for (const root of container.rootNodes) {
        root.dispose(false, false);
    }

    function setEnabled(enabled: boolean) {
        for (const mesh of meshes) {
            mesh.setEnabled(enabled && mesh.thinInstanceCount > 0);
        }
    }

    return { setEnabled };
}

function placeInstances(mesh: Mesh, placements: PropPlacement[]) {
    const matrices = new Float32Array(Math.max(1, placements.length) * MATRIX_SIZE);
    for (const [index, { x, y, z, yaw, scale }] of placements.entries()) {
        const offset = index * MATRIX_SIZE;
        const cos = Math.cos(yaw) * scale;
        const sin = Math.sin(yaw) * scale;
        matrices[offset] = cos;
        matrices[offset + 2] = -sin;
        matrices[offset + 5] = scale;
        matrices[offset + 8] = sin;
        matrices[offset + 10] = cos;
        matrices[offset + 12] = x;
        matrices[offset + 13] = y;
        matrices[offset + 14] = z;
        matrices[offset + 15] = 1;
    }

    mesh.thinInstanceSetBuffer('matrix', matrices, MATRIX_SIZE, true);
    mesh.thinInstanceCount = placements.length;
    mesh.thinInstanceRefreshBoundingInfo();
    mesh.freezeWorldMatrix();
}
