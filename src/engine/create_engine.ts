import { Engine } from '@babylonjs/core/Engines/engine';

export function createEngine(canvas: HTMLCanvasElement) {
    const maxPixelRatio = 1.5;

    const engine = new Engine(canvas, true, {
        powerPreference: 'high-performance',
        stencil: false,
        preserveDrawingBuffer: false,
        adaptToDeviceRatio: false,
    });

    const resizeObserver = new ResizeObserver(() => {
        engine.setHardwareScalingLevel(1 / Math.min(devicePixelRatio, maxPixelRatio));
    });
    resizeObserver.observe(canvas);

    return engine;
}
