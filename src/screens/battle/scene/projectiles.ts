import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Lerp } from '@babylonjs/core/Maths/math.scalar.functions';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { createMissiles } from '../../../render/missiles';
import { definitionOf } from '../../../sim/entities';
import type { BattleFrame, WarmUpSpot } from './battle_visual';

export function createProjectiles(root: TransformNode) {
    const projectileY = 1;
    const squadColor = Color3.White();
    const enemyColor = new Color3(1, 0.6, 0.6);

    const missiles = createMissiles(root);

    function draw({ game, interpolation, renderTime }: BattleFrame) {
        missiles.clear();
        for (const projectile of game.projectiles) {
            const length = Math.hypot(projectile.velocityX, projectile.velocityZ);
            const speed = length === 0 ? 1 : length;
            const { weapon } = definitionOf(projectile.source);
            const x = Lerp(projectile.previousX, projectile.x, interpolation);
            const z = Lerp(projectile.previousZ, projectile.z, interpolation);
            missiles.add(
                weapon,
                x,
                projectileY,
                z,
                projectile.velocityX / speed,
                projectile.velocityZ / speed,
                renderTime,
                projectile.source.kind === 'squad' ? squadColor : enemyColor,
            );
        }
        missiles.flush();
    }

    function warmUp({ y, z }: WarmUpSpot) {
        missiles.warmUp(y, z);
    }

    return { draw, warmUp, clear: missiles.clear };
}
