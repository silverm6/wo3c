import type { Scene } from '@babylonjs/core/scene';
import { waitForPaint } from '../util/wait_for_paint';

export function whenSceneReady(scene: Scene) {
    return new Promise<void>((resolve) => {
        let ready = false;

        function finish() {
            ready = true;
            resolve();
        }

        function check() {
            if (ready) {
                return;
            }
            if (scene.isReady(false)) {
                finish();
                return;
            }

            void waitForPaint().then(check);
        }

        void scene.whenReadyAsync().then(finish);
        void waitForPaint().then(check);
    });
}
