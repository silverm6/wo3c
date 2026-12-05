import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';
import type { AssetContainer } from '@babylonjs/core/assetContainer';
import type { Scene } from '@babylonjs/core/scene';
import { registerBuiltInLoaders } from '@babylonjs/loaders/dynamic';
import { modelUrl, type ModelId } from '../rulebook/models';

export type UnitLoader = ReturnType<typeof createUnitLoader>;

registerBuiltInLoaders();

export function createUnitLoader(scene: Scene, onProgress: (loaded: number, total: number) => void) {
    const cache = new Map<ModelId, Promise<AssetContainer>>();
    let loaded = 0;

    function loadUnitModel(id: ModelId) {
        let loading = cache.get(id);
        if (!loading) {
            const url = modelUrl(id);
            loading = LoadAssetContainerAsync(url, scene);
            cache.set(id, loading);
            onProgress(loaded, cache.size);
            loading.then(
                () => {
                    loaded++;
                    onProgress(loaded, cache.size);
                },
                () => undefined,
            );
        }

        return loading;
    }

    return loadUnitModel;
}
