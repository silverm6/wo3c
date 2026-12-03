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

interface MissileLook {
    size: number;
    spin: number;
    cutout: boolean;
}

// TODO: the meshes and textures in assets/missiles are Warcraft III missiles, pulled from a local install by
// `pnpm missiles` as placeholders. Replace them with original art before the game is shared.
const MESHES = import.meta.glob<MissileMesh>('../../assets/missiles/*.json', { eager: true, import: 'default' });
const TEXTURES = import.meta.glob<string>('../../assets/missiles/*.png', {
    eager: true,
    import: 'default',
    query: '?url',
});

const LOOKS: { [Key in WeaponId]?: MissileLook } = {
    arrow: { size: 1.1, spin: 0, cutout: true },
    glaive: { size: 0.8, spin: 16, cutout: false },
    hammer: { size: 0.75, spin: 0, cutout: false },
    boulder: { size: 0.75, spin: 0, cutout: false },
    frost: { size: 0.8, spin: 0, cutout: false },
};

const WHITE = Color3.White();

export function createMissiles(scene: Scene) {
    const batches = new Map<WeaponId, InstanceBatch>();

    for (const weapon of Object.keys(LOOKS) as WeaponId[]) {
        const source = MESHES[`../../assets/missiles/${weapon}.json`]!;
        const mesh = new Mesh(`missile-${weapon}`, scene);
        const data = new VertexData();
        data.positions = source.positions;
        data.uvs = source.uvs;
        data.indices = source.indices;
        data.applyToMesh(mesh);

        const { cutout } = LOOKS[weapon]!;
        const texture = new Texture(TEXTURES[`../../assets/missiles/${weapon}.png`]!, scene, {
            samplingMode: cutout ? Texture.NEAREST_SAMPLINGMODE : Texture.TRILINEAR_SAMPLINGMODE,
        });
        texture.hasAlpha = cutout;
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
        time: number,
        color: Color3,
    ) {
        const look = LOOKS[weapon];
        if (!look) {
            return;
        }

        const { size, spin } = look;
        const facingX = spin === 0 ? directionX : Math.cos(time * spin);
        const facingZ = spin === 0 ? directionZ : Math.sin(time * spin);
        batches.get(weapon)!.addTurned(x, y, z, size, size, size, facingX, facingZ, color);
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
