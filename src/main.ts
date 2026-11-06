import { Scene } from '@babylonjs/core/scene';
import { createUnitLoader } from '@/assets/unit_loader';
import { createEngine } from '@/engine/create_engine';
import { startLoop } from '@/engine/loop';
import { createMenuBackdrop } from '@/menu/backdrop';
import { createMainMenu } from '@/menu/main_menu';
import { createWorld } from '@/sim/world';
import { createFpsCounter } from '@/ui/fps';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const engine = createEngine(canvas);
const scene = new Scene(engine);
const world = createWorld();
const loadUnit = createUnitLoader(scene);
const updateFps = createFpsCounter(engine, document.getElementById('fps')!);

const menu = createMainMenu();
const backdrop = await createMenuBackdrop(scene, world, loadUnit);
scene.executeWhenReady(menu.reveal);

startLoop(engine, {
  tick: backdrop.tick,
  render: (alpha, dt) => {
    backdrop.render(alpha, dt);
    scene.render();
    updateFps(dt);
  },
});

await menu.played;
// TODO: a promise only resolves once, so this can't handle returning to the menu and playing again
