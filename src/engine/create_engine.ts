import { Engine } from '@babylonjs/core/Engines/engine';

const MAX_PIXEL_RATIO = 1.5;

export function createEngine(canvas: HTMLCanvasElement) {
    const engine = new Engine(canvas, true, {
        powerPreference: 'high-performance',
        stencil: false,
        preserveDrawingBuffer: false,
        adaptToDeviceRatio: false,
    });

    const resizeObserver = new ResizeObserver(() => {
        engine.setHardwareScalingLevel(1 / Math.min(devicePixelRatio, MAX_PIXEL_RATIO));
    });
    resizeObserver.observe(canvas);

    return engine;
}
