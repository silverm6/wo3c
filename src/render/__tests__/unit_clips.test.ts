import { readFileSync } from 'node:fs';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';
import { Scene } from '@babylonjs/core/scene';
import { registerBuiltInLoaders } from '@babylonjs/loaders/dynamic';
import { describe, expect, it } from 'vitest';
import { MODEL_IDS } from '../../rulebook/models';
import { findClips } from '../unit_views';

registerBuiltInLoaders();

describe('unit models', () => {
    it.each(MODEL_IDS)('%s has walk, death and attack clips', async (model) => {
        const engine = new NullEngine();
        const scene = new Scene(engine);
        const bytes = readFileSync(`public/units/${model}.glb`);
        const data = new Uint8Array(bytes);
        const container = await LoadAssetContainerAsync(data, scene, { pluginExtension: '.glb' });
        const entry = container.instantiateModelsToScene((name) => name, false, { doNotInstantiate: true });
        expect(() => findClips(entry)).not.toThrow();
        scene.getEngine().dispose();
    });
});
