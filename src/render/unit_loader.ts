import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';
import type { AssetContainer } from '@babylonjs/core/assetContainer';
import type { Scene } from '@babylonjs/core/scene';
import { modelUrl, type ModelId } from '../rulebook/models';

export type UnitLoader = ReturnType<typeof createUnitLoader>;
export type ModelContainers = { [Id in ModelId]?: AssetContainer };

export function createUnitLoader(scene: Scene, onProgress: (loaded: number, total: number) => void) {
    const cache: { [Id in ModelId]?: Promise<AssetContainer> } = {};
    let requested = 0;
    let loaded = 0;

    function loadUnitModel(id: ModelId) {
        const cached = cache[id];
        if (cached !== undefined) {
            return cached;
        }

        const loading = loadStoppedContainer(id, scene);
        cache[id] = loading;
        requested++;
        onProgress(loaded, requested);
        loading.then(
            () => {
                loaded++;
                onProgress(loaded, requested);
            },
            () => undefined,
        );

        return loading;
    }

    return loadUnitModel;
}

async function loadStoppedContainer(id: ModelId, scene: Scene) {
    const url = modelUrl(id);
    const container = await LoadAssetContainerAsync(url, scene);
    for (const group of container.animationGroups) {
        group.stop();
    }

    return container;
}
