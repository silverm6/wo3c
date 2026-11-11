import { Engine } from '@babylonjs/core/Engines/engine';

const MAX_PIXEL_RATIO = 1.5;

export function createEngine(canvas: HTMLCanvasElement) {
    const engine = new Engine(canvas, true, {
        powerPreference: 'high-performance',
        stencil: false,
        preserveDrawingBuffer: false,
        adaptToDeviceRatio: false,
    });

    function applyRatio() {
        engine.setHardwareScalingLevel(1 / Math.min(devicePixelRatio, MAX_PIXEL_RATIO));
    }

    applyRatio();
    new ResizeObserver(applyRatio).observe(canvas);

    return engine;
}
