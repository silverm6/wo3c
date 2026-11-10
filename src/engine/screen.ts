import type { Scene } from '@babylonjs/core/scene';
import type { UnitLoader } from '@/assets/unit_loader';

export interface Screen {
  tick(dt: number): void;
  render(alpha: number, dt: number): void;
  dispose(): void;
}

export interface ScreenContext {
  readonly scene: Scene;
  readonly loadUnit: UnitLoader;
}
