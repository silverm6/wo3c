import { Scene } from '@babylonjs/core/scene';
import { createUnitLoader } from '@/render/unit_loader';
import { createEngine } from '@/engine/create_engine';
import { startLoop } from '@/engine/loop';
import type { Screen, ScreenContext } from '@/engine/screen';
import { createMenuScreen } from '@/menu/menu_screen';
import { createFpsCounter } from '@/ui/fps';
import { mountHud } from '@/ui/hud';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const engine = createEngine(canvas);
const scene = new Scene(engine);
const context: ScreenContext = { scene, ui: document.getElementById('ui')!, loadUnit: createUnitLoader(scene) };
const fpsCounter = createFpsCounter(engine);
mountHud(document.getElementById('hud')!, { fps: fpsCounter.fps });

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
    tick: (deltaTime) => screen?.tick(deltaTime),
    render: (alpha, deltaTime) => {
        screen?.render(alpha, deltaTime);
        scene.render();
        fpsCounter.update(deltaTime);
    },
});
