import { readFileSync } from 'node:fs';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';
import { Scene } from '@babylonjs/core/scene';
import { registerBuiltInLoaders } from '@babylonjs/loaders/dynamic';
import { describe, expect, it } from 'vitest';
import { ENEMIES } from '@/rulebook/enemies';
import { SQUAD_UNITS } from '@/rulebook/squad';
import { findClips } from '@/render/unit_views';

registerBuiltInLoaders();

const MODELS = [...new Set([...Object.values(SQUAD_UNITS), ...Object.values(ENEMIES)].map(({ model }) => model))];

describe('unit models', () => {
    it.each(MODELS)('%s has walk, death and attack clips', async (model) => {
        const scene = new Scene(new NullEngine());
        const bytes = readFileSync(`public/units/${model}.glb`);
        const container = await LoadAssetContainerAsync(new Uint8Array(bytes), scene, { pluginExtension: '.glb' });
        const entry = container.instantiateModelsToScene((name) => name, false, { doNotInstantiate: true });
        const clips = findClips(entry);

        expect(clips.walk).toBeDefined();
        expect(clips.death).toBeDefined();
        expect(clips.attacks.length).toBeGreaterThan(0);
        scene.getEngine().dispose();
    });
});
