import { readFileSync } from 'node:fs';
import { TargetCamera } from '@babylonjs/core/Cameras/targetCamera';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Scene } from '@babylonjs/core/scene';
import { registerBuiltInLoaders } from '@babylonjs/loaders/dynamic';
import { describe, expect, it } from 'vitest';
import type { ModelId } from '../../rulebook/models';
import { UNIT_MODELS } from '../../rulebook/roster';
import type { MovingEntity } from '../../sim/entities';
import type { BlobShadows } from '../blob_shadows';
import { createUnitCrowd, type CrowdModel } from '../unit_crowd';
import { createUnitViews } from '../unit_views';

describe('createUnitCrowd', () => {
    it.each(UNIT_MODELS)('has a part for everything %s shows', async (id) => {
        const { model } = await setup(id);
        const { walk, stand, death, attacks } = model.clips;

        for (const clip of [walk, stand, death!, ...attacks]) {
            expect(clip.shownParts).toHaveLength(clip.frameCount);
            for (const meshIndex of clip.shownParts.flat()) {
                expect(model.parts[meshIndex]).toBeDefined();
            }
        }
    });

    it('puts a unit in the list of each part its pose shows and no other', async () => {
        const { crowd, model, addUnit, views } = await setup('elf_archer');
        addUnit(0, 0);
        addUnit(1, 0);

        crowd.beginFrame();
        views.update(1, 0);

        const shown = new Set(model.clips.stand.shownParts[0]);
        for (const [meshIndex, part] of Object.entries(model.parts)) {
            const isShown = shown.has(Number(meshIndex));

            expect(part.count).toBe(isShown ? 2 : 0);
        }
    });

    it('skips units outside the view and draws them again once they are back in it', async () => {
        const { crowd, model, addUnit, views } = await setup('elf_archer');
        const unit = addUnit(0, -60);

        crowd.beginFrame();
        views.update(1, 0);

        expect(mostDrawn(model)).toBe(0);

        unit.z = 0;
        crowd.beginFrame();
        views.update(1, 0);

        expect(mostDrawn(model)).toBe(1);
    });

    it('flashes only the unit that was hit, and only for a moment', async () => {
        const { crowd, model, addUnit, views } = await setup('elf_archer');
        const red = new Color3(1, 0, 0);
        addUnit(0, 0);
        const hit = addUnit(1, 0);
        const [meshIndex] = model.clips.stand.shownParts[0]!;
        const part = model.parts[meshIndex!]!;

        views.flash(hit, red);
        crowd.beginFrame();
        views.update(1, 0);
        const flashes = [...part.vectors[1]!];

        expect(flashes.slice(0, 8)).toEqual([0, 0, 0, 0, 1, 0, 0, 0.75]);

        crowd.beginFrame();
        views.update(1, 1);

        expect(part.vectors[1]![7]).toBe(0);
    });
});

async function setup(id: ModelId) {
    registerBuiltInLoaders();

    const engine = new NullEngine();
    const scene = new Scene(engine);
    const cameraPosition = new Vector3(0, 1, -20);
    scene.activeCamera = new TargetCamera('camera', cameraPosition, scene);

    const bytes = readFileSync(`public/units/${id}.glb`);
    const data = new Uint8Array(bytes);
    const container = await LoadAssetContainerAsync(data, scene, { pluginExtension: '.glb' });

    const crowd = createUnitCrowd(scene);
    const model = crowd.modelOf(container);
    const shadows: BlobShadows = { followSun() {}, add() {}, clear() {}, flush() {} };
    const views = createUnitViews<MovingEntity>(crowd, shadows);

    function addUnit(x: number, z: number) {
        const unit = { x, z, previousX: x, previousZ: z, velocityX: 0, velocityZ: 0 };
        views.addUnit(unit, container);

        return unit;
    }

    return { crowd, model, views, addUnit };
}

function mostDrawn(model: CrowdModel) {
    const counts = Object.values(model.parts).map((part) => part.count);

    return Math.max(...counts);
}
