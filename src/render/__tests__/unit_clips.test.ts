import { readFileSync } from 'node:fs';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';
import { Scene } from '@babylonjs/core/scene';
import { registerBuiltInLoaders } from '@babylonjs/loaders/dynamic';
import { describe, expect, it } from 'vitest';
import { UNIT_MODELS } from '../../rulebook/roster';
import { findClips } from '../unit_views';

registerBuiltInLoaders();

describe('unit models', () => {
    it.each(UNIT_MODELS)('%s has walk, death and attack clips', async (model) => {
        const engine = new NullEngine();
        const scene = new Scene(engine);
        const bytes = readFileSync(`public/units/${model}.glb`);
        const data = new Uint8Array(bytes);
        const container = await LoadAssetContainerAsync(data, scene, { pluginExtension: '.glb' });
        const entry = container.instantiateModelsToScene((name) => name, false, { doNotInstantiate: true });
        const clips = findClips(entry);

        expect(clips.walk).toBeDefined();
        expect(clips.death).toBeDefined();
        expect(clips.attacks.length).toBeGreaterThan(0);
        scene.getEngine().dispose();
    });
});
