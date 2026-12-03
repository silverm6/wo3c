import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';
import type { AssetContainer } from '@babylonjs/core/assetContainer';
import type { Scene } from '@babylonjs/core/scene';
import { registerBuiltInLoaders } from '@babylonjs/loaders/dynamic';
import { modelUrl, type ModelId } from '../rulebook/models';

registerBuiltInLoaders();

export function createUnitLoader(scene: Scene, onProgress: (loaded: number, total: number) => void) {
    const cache = new Map<ModelId, Promise<AssetContainer>>();
    let loaded = 0;

    function load(id: ModelId) {
        let pending = cache.get(id);
        if (!pending) {
            pending = LoadAssetContainerAsync(modelUrl(id), scene);
            cache.set(id, pending);
            onProgress(loaded, cache.size);
            pending.then(
                () => {
                    loaded++;
                    onProgress(loaded, cache.size);
                },
                () => undefined,
            );
        }

        return pending;
    }

    return load;
}

export type UnitLoader = ReturnType<typeof createUnitLoader>;
