import type { Scene } from '@babylonjs/core/scene';
import { waitForPaint } from '../util/wait_for_paint';

export function whenSceneReady(scene: Scene) {
    return new Promise<void>((resolve) => {
        let resolved = false;

        function resolveOnce() {
            resolved = true;
            resolve();
        }

        function pollReady() {
            if (resolved) {
                return;
            }
            if (scene.isReady(false)) {
                resolveOnce();
                return;
            }

            void waitForPaint().then(pollReady);
        }

        void scene.whenReadyAsync().then(resolveOnce);
        void waitForPaint().then(pollReady);
    });
}
