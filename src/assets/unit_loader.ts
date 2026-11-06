import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';
import type { AssetContainer } from '@babylonjs/core/assetContainer';
import type { Scene } from '@babylonjs/core/scene';
import { registerBuiltInLoaders } from '@babylonjs/loaders/dynamic';
import { unitModelUrl, type UnitId } from '@/data/units';

registerBuiltInLoaders();

export class UnitLoader {
  private readonly cache = new Map<UnitId, Promise<AssetContainer>>();

  constructor(private readonly scene: Scene) {}

  load(id: UnitId): Promise<AssetContainer> {
    let pending = this.cache.get(id);
    if (!pending) {
      pending = LoadAssetContainerAsync(unitModelUrl(id), this.scene);
      this.cache.set(id, pending);
    }
    return pending;
  }
}
