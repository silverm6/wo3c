import { readFileSync } from 'node:fs';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';
import { Scene } from '@babylonjs/core/scene';
import { registerBuiltInLoaders } from '@babylonjs/loaders/dynamic';
import type { ModelId } from '../../rulebook/models';

export async function loadModelFile(model: ModelId) {
    registerBuiltInLoaders();

    const engine = new NullEngine();
    const scene = new Scene(engine);

    const bytes = readFileSync(`public/units/${model}.glb`);
    const data = new Uint8Array(bytes);
    const container = await LoadAssetContainerAsync(data, scene, { pluginExtension: '.glb' });
    const entry = container.instantiateModelsToScene((name) => name, false, { doNotInstantiate: true });

    return { engine, scene, entry };
}
