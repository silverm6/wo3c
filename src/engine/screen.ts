import type { Scene } from '@babylonjs/core/scene';
import type { Sfx } from '../audio/sfx';
import type { UnitLoader } from '../render/unit_loader';
import type { UnitPool } from '../render/unit_views';

export interface Screen {
    tick(secondsSinceLastUpdate: number): void;
    render(interpolation: number, secondsSinceLastUpdate: number): void;
    dispose(): void;
}

export interface ScreenContext {
    scene: Scene;
    uiRoot: HTMLElement;
    loadUnit: UnitLoader;
    unitPool: UnitPool;
    sfx: Sfx;
}
