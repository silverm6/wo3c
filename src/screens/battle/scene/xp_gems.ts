import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { createInstanceBatch } from '../../../render/instance_batch';
import { createXpGemMesh } from '../../../render/xp_gem';
import type { BattleFrame, WarmUpSpot } from './battle_visual';
import { ORB_COLORS, orbPose } from './orbs';

export function createXpGems(root: TransformNode) {
    const gemWidth = 0.4;
    const gemHeight = 0.52;
    const spinSpeed = 2.5;
    const phasePerSecond = 2.4;
    const bobHeight = 0.05;
    const bobSpeed = 4;

    const scene = root.getScene();
    const mesh = createXpGemMesh('xp-gems', ORB_COLORS.xp, scene);
    mesh.parent = root;
    const gems = createInstanceBatch(mesh);

    function draw({ game, interpolation, renderTime }: BattleFrame) {
        gems.clear();
        for (const orb of game.orbs) {
            if (orb.kind !== 'xp') {
                continue;
            }

            const { x, y, z, growScale, popProgress } = orbPose(orb, interpolation);
            const phase = (game.time - orb.age) * phasePerSecond;
            const angle = renderTime * spinSpeed + phase;
            const bob = Math.sin(renderTime * bobSpeed + phase) * bobHeight * popProgress;
            const width = gemWidth * growScale;
            gems.add(
                x,
                y + bob,
                z,
                width,
                gemHeight * growScale,
                width,
                ORB_COLORS.xp,
                1,
                Math.cos(angle),
                Math.sin(angle),
            );
        }
        gems.flush();
    }

    function warmUp({ y, z }: WarmUpSpot) {
        gems.add(0, y, z, 1, 1, 1, ORB_COLORS.xp);
        gems.flush();
    }

    return { draw, warmUp, clear: gems.clear };
}
