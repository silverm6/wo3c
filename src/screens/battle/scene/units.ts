import { Color3 } from '@babylonjs/core/Maths/math.color';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { createBlobShadows } from '../../../render/blob_shadows';
import type { UnitCrowd } from '../../../render/unit_crowd';
import type { ModelContainers } from '../../../render/unit_loader';
import { createUnitViews, headingOf } from '../../../render/unit_views';
import { FLY_HEIGHT } from '../../../rulebook/rules';
import { definitionOf, type Unit } from '../../../sim/entities';
import type { BattleFrame, WarmUpSpot } from './battle_visual';
import { createWildlife } from './wildlife';

export type Units = ReturnType<typeof createUnits>;

export function createUnits(
    root: TransformNode,
    crowd: UnitCrowd,
    modelContainers: ModelContainers,
    groundHeightAt: (x: number, z: number) => number,
) {
    const squadHeading = headingOf(0, 1);
    const enemyHeading = headingOf(0, -1);
    const warmUpColor = Color3.White();

    const shadows = createBlobShadows(root);
    const views = createUnitViews<Unit>(crowd, shadows);
    const wildlife = createWildlife(crowd, shadows, modelContainers, groundHeightAt);

    function spawn(unit: Unit) {
        const isSquad = unit.kind === 'squad';
        const { model, modelScale } = definitionOf(unit);
        const container = modelContainers[model]!;
        views.addUnit(unit, container, {
            scale: modelScale,
            flyHeight: unit.stats.flying ? FLY_HEIGHT : 0,
            heading: isSquad ? squadHeading : enemyHeading,
            lockHeading: isSquad,
        });
    }

    function draw({ interpolation, secondsSinceLastUpdate, daylight }: BattleFrame) {
        shadows.followSun(daylight);
        shadows.clear();
        crowd.beginFrame();
        views.update(interpolation, secondsSinceLastUpdate);
        wildlife.update(interpolation, secondsSinceLastUpdate);
        crowd.endFrame();
        shadows.flush();
    }

    function warmUp({ z }: WarmUpSpot) {
        const containers = Object.values(modelContainers);
        crowd.warmUp(containers, z, warmUpColor);
        shadows.add(0, 0, z, 1, 0, 1);
        shadows.flush();
    }

    function clear() {
        views.clear();
        wildlife.clear();
        shadows.clear();
    }

    return {
        spawn,
        playAttack: views.playAttack,
        flash: views.flash,
        playDeath: views.playDeath,
        start: wildlife.spawn,
        tick: wildlife.tick,
        draw,
        warmUp,
        clear,
    };
}
