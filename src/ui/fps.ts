import type { Engine } from '@babylonjs/core/Engines/engine';

const INTERVAL = 0.5;

export function createFpsCounter(engine: Engine, el: HTMLElement) {
  let timer = 0;

  function update(dt: number): void {
    timer += dt;
    if (timer < INTERVAL) {
      return;
    }
    timer = 0;
    el.textContent = `${engine.getFps().toFixed(0)} fps`;
  }

  return update;
}
