import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';
import type { AssetContainer } from '@babylonjs/core/assetContainer';
import type { Scene } from '@babylonjs/core/scene';
import { registerBuiltInLoaders } from '@babylonjs/loaders/dynamic';
import { unitModelUrl, type UnitId } from '@/data/units';

registerBuiltInLoaders();

/** Loads each unit model once; later calls for the same id share the same promise. */
export function createUnitLoader(scene: Scene) {
  const cache = new Map<UnitId, Promise<AssetContainer>>();

  const load = (id: UnitId): Promise<AssetContainer> => {
    let pending = cache.get(id);
    if (!pending) {
      pending = LoadAssetContainerAsync(unitModelUrl(id), scene);
      cache.set(id, pending);
    }
    return pending;
  };

  return { load };
}

export type UnitLoader = ReturnType<typeof createUnitLoader>;
