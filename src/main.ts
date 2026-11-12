import { Scene } from '@babylonjs/core/scene';
import { createBattleScreen } from '@/screens/battle/battle_screen';
import { createUnitLoader } from '@/render/unit_loader';
import { createEngine } from '@/engine/create_engine';
import { startLoop } from '@/engine/loop';
import type { Screen, ScreenContext } from '@/engine/screen';
import { createMenuScreen } from '@/screens/menu/menu_screen';
import { createFpsCounter } from '@/ui/fps';
import { mountFpsDisplay } from '@/ui/fps_display';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const engine = createEngine(canvas);
const scene = new Scene(engine);
const context: ScreenContext = { scene, ui: document.getElementById('ui')!, loadUnit: createUnitLoader(scene) };
const fpsCounter = createFpsCounter(engine);
mountFpsDisplay(document.getElementById('hud')!, { fps: fpsCounter.fps });

let screen: Screen | undefined;

function setScreen(next: Screen) {
    screen?.dispose();
    screen = next;
}

async function showMenu() {
    setScreen(await createMenuScreen(context, () => void startBattle()));
}

async function startBattle() {
    setScreen(
        await createBattleScreen(context, {
            onRestart: () => void startBattle(),
            onExit: () => void showMenu(),
        }),
    );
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
