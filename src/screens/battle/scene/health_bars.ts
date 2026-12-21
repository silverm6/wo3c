import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Lerp } from '@babylonjs/core/Maths/math.scalar.functions';
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { createInstanceBatch } from '../../../render/instance_batch';
import { createUnlitMaterial } from '../../../render/materials';
import { FLY_HEIGHT } from '../../../rulebook/rules';
import type { Enemy, SquadGroup } from '../../../sim/entities';
import type { BattleFrame, WarmUpSpot } from './battle_visual';
import { CAMERA_PITCH } from './battlefield';

export function createHealthBars(root: TransformNode) {
    const backgroundColor = Color3.Black();
    const borderSize = 0.012;
    const thickness = 0.1;
    const minWidth = 0.5;
    const widthPerRadius = 1.4;
    const groupBarWidth = 0.9;
    const fillLift = 0.03;
    const fillLiftY = Math.sin(CAMERA_PITCH) * fillLift;
    const fillLiftZ = -Math.cos(CAMERA_PITCH) * fillLift;

    const scene = root.getScene();
    const mesh = CreatePlane('health-bars', { size: 1 }, scene);
    mesh.material = createUnlitMaterial('health-bars', scene);
    mesh.parent = root;
    const bars = createInstanceBatch(mesh, CAMERA_PITCH);

    const fillColor = new Color3();

    function draw({ game, interpolation }: BattleFrame) {
        bars.clear();
        for (const enemy of game.enemies) {
            if (enemy.hp < enemy.stats.hp) {
                addEnemyBar(enemy, interpolation);
            }
        }
        for (const group of game.squadGroups) {
            addGroupBar(group, interpolation);
        }
        bars.flush();
    }

    function addEnemyBar(enemy: Enemy, interpolation: number) {
        const { hp, radius, flying } = enemy.stats;
        const x = Lerp(enemy.previousX, enemy.x, interpolation);
        const z = Lerp(enemy.previousZ, enemy.z, interpolation);
        const y = barHeight(radius, flying);
        addBar(x, y, z, Math.max(minWidth, radius * widthPerRadius), enemy.hp / hp);
    }

    // One bar per group at the average position of its living troops, shown only while the group is hurt.
    function addGroupBar(group: SquadGroup, interpolation: number) {
        let living = 0;
        let x = 0;
        let z = 0;
        for (const member of group.members) {
            if (member.alive) {
                living++;
                x += Lerp(member.previousX, member.x, interpolation);
                z += Lerp(member.previousZ, member.z, interpolation);
            }
        }

        const maxHp = living * group.stats.hp;
        if (living === 0 || group.hp >= maxHp) {
            return;
        }

        const { radius, flying } = group.members[0]!.stats;
        const y = barHeight(radius, flying);
        addBar(x / living, y, z / living, groupBarWidth, group.hp / maxHp);
    }

    // The fill goes from green at full health through yellow at half to red at empty, and is left-aligned on the
    // background.
    function addBar(x: number, y: number, z: number, width: number, healthFraction: number) {
        const filledWidth = healthFraction * width;
        fillColor.set(Math.min(1, 2 - 2 * healthFraction), Math.min(1, 2 * healthFraction), 0);

        bars.add(x, y, z, width + borderSize * 2, thickness + borderSize * 2, 1, backgroundColor);
        bars.add(x - (width - filledWidth) / 2, y + fillLiftY, z + fillLiftZ, filledWidth, thickness, 1, fillColor);
    }

    function warmUp({ y, z }: WarmUpSpot) {
        bars.add(0, y, z, 1, 1, 1, backgroundColor);
        bars.flush();
    }

    return { draw, warmUp, clear: bars.clear };
}

function barHeight(radius: number, flying: boolean) {
    const barBaseY = 0.8;
    const barYPerRadius = 2.2;

    return (flying ? FLY_HEIGHT : 0) + barBaseY + radius * barYPerRadius;
}
