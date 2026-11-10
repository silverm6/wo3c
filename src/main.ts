import { Scene } from '@babylonjs/core/scene';
import { createUnitLoader } from '@/render/unit_loader';
import { createEngine } from '@/engine/create_engine';
import { startLoop } from '@/engine/loop';
import type { Screen, ScreenContext } from '@/engine/screen';
import { createMenuScreen } from '@/menu/menu_screen';
import { createFpsCounter } from '@/ui/fps';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const engine = createEngine(canvas);
const scene = new Scene(engine);
const context: ScreenContext = { scene, loadUnit: createUnitLoader(scene) };
const updateFps = createFpsCounter(engine, document.getElementById('fps')!);

let screen: Screen | undefined;

function setScreen(next: Screen) {
  screen?.dispose();
  screen = next;
}

async function showMenu() {
  const menu = await createMenuScreen(context, startGame);

  setScreen(menu);
}

function startGame() {
  // TODO: there is no game screen yet, so Play only hides the menu and the backdrop keeps running
}

await showMenu();

startLoop(engine, {
  tick: (dt) => screen?.tick(dt),
  render: (alpha, dt) => {
    screen?.render(alpha, dt);
    scene.render();
    updateFps(dt);
  },
});
