import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { createInstanceBatch, type InstanceBatch } from './instance_batch';
import { createUnlitMaterial } from './materials';
import type { WeaponId } from '../rulebook/combat';

interface MissileMesh {
    positions: number[];
    uvs: number[];
    indices: number[];
}

interface MissileStyle {
    size: number;
    spin: number;
    alphaCutout: boolean;
}

export function createMissiles(root: TransformNode) {
    const missileMeshes = import.meta.glob<MissileMesh>('../../assets/missiles/*.json', {
        eager: true,
        import: 'default',
    });
    const missileTextures = import.meta.glob<string>('../../assets/missiles/*.webp', {
        eager: true,
        import: 'default',
        query: '?url',
    });
    const missileStyles: { [Key in WeaponId]?: MissileStyle } = {
        arrow: { size: 1.1, spin: 0, alphaCutout: true },
        glaive: { size: 0.8, spin: 16, alphaCutout: false },
        hammer: { size: 0.75, spin: 0, alphaCutout: false },
        boulder: { size: 0.75, spin: 0, alphaCutout: false },
        frost: { size: 0.8, spin: 0, alphaCutout: false },
    };
    const white = Color3.White();

    const scene = root.getScene();
    const batches: { [Weapon in WeaponId]?: InstanceBatch } = {};

    for (const weapon of Object.keys(missileStyles) as WeaponId[]) {
        const meshData = missileMeshes[`../../assets/missiles/${weapon}.json`]!;
        const mesh = new Mesh(`missile-${weapon}`, scene);

        const vertexData = new VertexData();
        vertexData.positions = meshData.positions;
        vertexData.uvs = meshData.uvs;
        vertexData.indices = meshData.indices;
        vertexData.applyToMesh(mesh);

        const { alphaCutout } = missileStyles[weapon]!;
        const texture = new Texture(missileTextures[`../../assets/missiles/${weapon}.webp`]!, scene, {
            samplingMode: alphaCutout ? Texture.NEAREST_SAMPLINGMODE : Texture.TRILINEAR_SAMPLINGMODE,
        });
        texture.hasAlpha = alphaCutout;

        mesh.material = createUnlitMaterial(`missile-${weapon}`, scene, texture);
        mesh.parent = root;

        const batch = createInstanceBatch(mesh);
        batches[weapon] = batch;
    }

    function add(
        weapon: WeaponId,
        x: number,
        y: number,
        z: number,
        directionX: number,
        directionZ: number,
        elapsed: number,
        color: Color3,
    ) {
        const style = missileStyles[weapon];
        if (style === undefined) {
            return;
        }

        const { size, spin } = style;
        const facingX = spin === 0 ? directionX : Math.cos(elapsed * spin);
        const facingZ = spin === 0 ? directionZ : Math.sin(elapsed * spin);
        batches[weapon]!.add(x, y, z, size, size, size, color, 1, facingX, facingZ);
    }

    const allBatches = Object.values(batches);

    function clear() {
        for (const batch of allBatches) {
            batch.clear();
        }
    }

    function flush() {
        for (const batch of allBatches) {
            batch.flush();
        }
    }

    function warmUp(y: number, z: number) {
        for (const batch of allBatches) {
            batch.clear();
            batch.add(0, y, z, 1, 1, 1, white);
            batch.flush();
        }
    }

    return { add, clear, flush, warmUp };
}
