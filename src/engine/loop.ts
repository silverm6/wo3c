import type { Engine } from '@babylonjs/core/Engines/engine';

export interface LoopHandlers {
  tick(dt: number): void;
  render(alpha: number, frameDt: number): void;
}

export const SIM_HZ = 30;
export const SIM_DT = 1 / SIM_HZ;
const MAX_TICKS_PER_FRAME = 5;

export function startLoop(engine: Engine, handlers: LoopHandlers): void {
  let acc = 0;

  engine.runRenderLoop(() => {
    const frameDt = Math.min(engine.getDeltaTime() / 1000, 0.25);
    acc += frameDt;

    let ticks = 0;
    while (acc >= SIM_DT && ticks < MAX_TICKS_PER_FRAME) {
      handlers.tick(SIM_DT);
      acc -= SIM_DT;
      ticks++;
    }

    if (ticks === MAX_TICKS_PER_FRAME) {
      acc = 0;
    }

    handlers.render(acc / SIM_DT, frameDt);
  });
}
