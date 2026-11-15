import { Scene } from '@babylonjs/core/scene';
import { loadBattleScreen } from '@/screens/battle/battle_screen';
import { createUnitLoader } from '@/render/unit_loader';
import { createEngine } from '@/engine/create_engine';
import { startLoop } from '@/engine/loop';
import type { Screen, ScreenContext } from '@/engine/screen';
import { loadMenuScreen } from '@/screens/menu/menu_screen';
import { createFpsCounter } from '@/ui/fps';
import { mountFpsDisplay } from '@/ui/fps_display';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const engine = createEngine(canvas);
const scene = new Scene(engine);
const context: ScreenContext = { scene, ui: document.getElementById('ui')!, loadUnit: createUnitLoader(scene) };
const fpsCounter = createFpsCounter(engine);
mountFpsDisplay(document.getElementById('hud')!, { fps: fpsCounter.fps });

let screen: Screen | undefined;

async function show(loading: Promise<() => Screen>) {
    const start = await loading;
    screen?.dispose();
    screen = start();
}

function showMenu() {
    return show(loadMenuScreen(context, () => void startBattle()));
}

function startBattle() {
    return show(
        loadBattleScreen(context, {
            onRestart: () => void startBattle(),
            onExit: () => void showMenu(),
        }),
    );
}

await showMenu();
await scene.whenReadyAsync();

startLoop(engine, {
    tick: (deltaTime) => screen?.tick(deltaTime),
    render: (alpha, deltaTime) => {
        screen?.render(alpha, deltaTime);
        scene.render();
        fpsCounter.update(deltaTime);
    },
});
