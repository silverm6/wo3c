import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { Scene } from '@babylonjs/core/scene';
import { createInstanceBatch, type InstanceBatch } from './instance_batch';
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

// TODO: the meshes and textures in assets/missiles are Warcraft III missiles, pulled from a local install by
// `pnpm missiles` as placeholders. Replace them with original art before the game is shared.
const MISSILE_MESHES = import.meta.glob<MissileMesh>('../../assets/missiles/*.json', {
    eager: true,
    import: 'default',
});
const MISSILE_TEXTURES = import.meta.glob<string>('../../assets/missiles/*.png', {
    eager: true,
    import: 'default',
    query: '?url',
});

const MISSILE_STYLES: { [Key in WeaponId]?: MissileStyle } = {
    arrow: { size: 1.1, spin: 0, alphaCutout: true },
    glaive: { size: 0.8, spin: 16, alphaCutout: false },
    hammer: { size: 0.75, spin: 0, alphaCutout: false },
    boulder: { size: 0.75, spin: 0, alphaCutout: false },
    frost: { size: 0.8, spin: 0, alphaCutout: false },
};

const WHITE = Color3.White();

export function createMissiles(scene: Scene) {
    const batches = new Map<WeaponId, InstanceBatch>();

    for (const weapon of Object.keys(MISSILE_STYLES) as WeaponId[]) {
        const meshData = MISSILE_MESHES[`../../assets/missiles/${weapon}.json`]!;
        const mesh = new Mesh(`missile-${weapon}`, scene);
        const vertexData = new VertexData();
        vertexData.positions = meshData.positions;
        vertexData.uvs = meshData.uvs;
        vertexData.indices = meshData.indices;
        vertexData.applyToMesh(mesh);

        const { alphaCutout } = MISSILE_STYLES[weapon]!;
        const texture = new Texture(MISSILE_TEXTURES[`../../assets/missiles/${weapon}.png`]!, scene, {
            samplingMode: alphaCutout ? Texture.NEAREST_SAMPLINGMODE : Texture.TRILINEAR_SAMPLINGMODE,
        });
        texture.hasAlpha = alphaCutout;
        const material = new StandardMaterial(`missile-${weapon}`, scene);
        material.disableLighting = true;
        material.emissiveColor = WHITE;
        material.backFaceCulling = false;
        material.diffuseTexture = texture;
        mesh.material = material;
        mesh.isPickable = false;
        const batch = createInstanceBatch(mesh);
        batches.set(weapon, batch);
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
        const style = MISSILE_STYLES[weapon];
        if (!style) {
            return;
        }

        const { size, spin } = style;
        const facingX = spin === 0 ? directionX : Math.cos(elapsed * spin);
        const facingZ = spin === 0 ? directionZ : Math.sin(elapsed * spin);
        batches.get(weapon)!.addFacing(x, y, z, size, size, size, facingX, facingZ, color);
    }

    function clear() {
        for (const batch of batches.values()) {
            batch.clear();
        }
    }

    function flush() {
        for (const batch of batches.values()) {
            batch.flush();
        }
    }

    function warmUp(y: number, z: number) {
        for (const batch of batches.values()) {
            batch.clear();
            batch.add(0, y, z, 1, 1, 1, WHITE);
            batch.flush();
        }
    }

    return { add, clear, flush, warmUp };
}
