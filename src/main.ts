import { Scene } from '@babylonjs/core/scene';
import { createEngine } from '@/engine/create_engine';
import { startLoop } from '@/engine/loop';
import { createCamera } from '@/render/create_camera';
import { createWorld } from '@/sim/world';
import { createFpsCounter } from '@/ui/fps';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const engine = createEngine(canvas);
const scene = new Scene(engine);
const world = createWorld();

const updateFps = createFpsCounter(engine, document.getElementById('fps')!);
createCamera(scene);

startLoop(engine, {
  tick: world.tick,
  render: (_alpha, dt) => {
    scene.render();
    updateFps(dt);
  },
});
