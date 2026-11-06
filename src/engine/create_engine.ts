import { Engine } from '@babylonjs/core/Engines/engine';

const MAX_PIXEL_RATIO = 1.5;

export function createEngine(canvas: HTMLCanvasElement): Engine {
  const engine = new Engine(canvas, true, {
    powerPreference: 'high-performance',
    stencil: false,
    preserveDrawingBuffer: false,
    adaptToDeviceRatio: false,
  });

  function applyRatio(): void {
    engine.setHardwareScalingLevel(1 / Math.min(devicePixelRatio, MAX_PIXEL_RATIO));
  }

  applyRatio();

  addEventListener('resize', () => {
    applyRatio();
    engine.resize();
  });

  return engine;
}
