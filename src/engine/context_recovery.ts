import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture';
import type { Scene } from '@babylonjs/core/scene';

interface RecoveryHandlers {
    onLost(): void;
    onRecovered(): void;
}

// The browser can reset the graphics card's state at any time, for example when the card is overloaded or the computer
// wakes from sleep. Babylon then recompiles every shader, and skips drawing units until theirs are done, so for a moment
// the player would fight enemies they can't see. This tells the game when to pause behind the loading screen and when
// everything can be drawn again. Frames must keep being drawn while it waits: Babylon only rebuilds its lighting texture
// during a render, and checking the scene before that texture is done compiles shaders that are thrown away again.
export function createContextRecovery(scene: Scene, { onLost, onRecovered }: RecoveryHandlers) {
    const engine = scene.getEngine();
    let state: 'drawing' | 'lost' | 'restoring' = 'drawing';

    engine.onContextLostObservable.add(() => {
        const wasDrawing = state === 'drawing';
        state = 'lost';
        if (wasDrawing) {
            onLost();
        }
    });

    engine.onContextRestoredObservable.add(() => {
        state = 'restoring';
    });

    scene.onAfterRenderObservable.add(() => {
        if (state === 'restoring' && isFullyDrawable(scene)) {
            state = 'drawing';
            onRecovered();
        }
    });

    return {
        get recovering() {
            return state !== 'drawing';
        },
    };
}

function isFullyDrawable(scene: Scene) {
    return isLightingTextureDecoded(scene) && scene.isReady() && scene.getEngine().areAllEffectsReady();
}

function isLightingTextureDecoded(scene: Scene) {
    const texture: BaseTexture | undefined = scene.environmentBRDFTexture;

    return texture === undefined || (texture.isReady() && !texture.isRGBD);
}
