import type { Scene } from '@babylonjs/core/scene';
import type { Sfx } from '@/audio/sfx';
import type { UnitLoader } from '@/render/unit_loader';

export interface Screen {
    tick(deltaTime: number): void;
    render(alpha: number, deltaTime: number): void;
    dispose(): void;
}

export interface ScreenContext {
    scene: Scene;
    ui: HTMLElement;
    loadUnit: UnitLoader;
    sfx: Sfx;
}
