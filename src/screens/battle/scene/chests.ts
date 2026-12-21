import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { createInstanceBatch } from '../../../render/instance_batch';
import { createUnlitMaterial } from '../../../render/materials';
import type { BattleFrame, WarmUpSpot } from './battle_visual';
import { ORB_COLORS, orbPose } from './orbs';

export function createChests(root: TransformNode) {
    const chestSize = 0.6;

    const scene = root.getScene();
    const mesh = CreateSphere('chests', { diameter: 1, segments: 8 }, scene);
    mesh.material = createUnlitMaterial('chests', scene);
    mesh.parent = root;
    const chests = createInstanceBatch(mesh);

    function draw({ game, interpolation }: BattleFrame) {
        chests.clear();
        for (const orb of game.orbs) {
            if (orb.kind !== 'chest') {
                continue;
            }

            const { x, y, z, growScale } = orbPose(orb, interpolation);
            const size = chestSize * growScale;
            chests.add(x, y, z, size, size, size, ORB_COLORS.chest);
        }
        chests.flush();
    }

    function warmUp({ y, z }: WarmUpSpot) {
        chests.add(0, y, z, 1, 1, 1, ORB_COLORS.chest);
        chests.flush();
    }

    return { draw, warmUp, clear: chests.clear };
}
