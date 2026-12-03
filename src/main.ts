import { Scene } from '@babylonjs/core/scene';
import { createSignal } from 'solid-js';
import { preloadIcons } from './screens/battle/icons';
import { mountLoadingScreen, type LoadPhase } from './ui/loading_screen';
import { createBattleScreen } from './screens/battle/battle_screen';
import { createBattleStage } from './screens/battle/battle_stage';
import { createUnitLoader } from './render/unit_loader';
import { createUnitPool } from './render/unit_views';
import { whenSceneReady } from './render/scene_ready';
import { createEngine } from './engine/create_engine';
import { startLoop } from './engine/loop';
import type { Screen, ScreenContext } from './engine/screen';
import { loadMenuScreen } from './screens/menu/menu_screen';
import type { BattleId } from './rulebook/battles';
import { mountFpsDisplay } from './ui/fps_display';
import { mountSoundControl } from './ui/sound_control';
import { createAudioSettings } from './audio/audio_settings';
import { createSfx } from './audio/sfx';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const engine = createEngine(canvas);
const scene = new Scene(engine);
scene.skipPointerMovePicking = true;
scene.skipPointerDownPicking = true;
scene.skipPointerUpPicking = true;
const sfx = createSfx();
const [loadPhase, setLoadPhase] = createSignal<LoadPhase>('models');
const [modelsLoaded, setModelsLoaded] = createSignal(0);
const [modelsTotal, setModelsTotal] = createSignal(0);
const loadUnit = createUnitLoader(scene, (loaded, total) => {
    setModelsLoaded(loaded);
    setModelsTotal(total);
});
const context: ScreenContext = {
    scene,
    ui: document.getElementById('ui')!,
    loadUnit,
    unitPool: createUnitPool(scene),
    sfx,
};
const hud = document.getElementById('hud')!;
const finishLoading = mountLoadingScreen(hud, { phase: loadPhase, loaded: modelsLoaded, total: modelsTotal });
const updateFps = mountFpsDisplay(hud);
const audioSettings = createAudioSettings(sfx);
mountSoundControl(hud, audioSettings);

let screen: Screen | undefined;

async function show(loading: Promise<() => Screen>) {
    const start = await loading;
    screen?.dispose();
    screen = start();
}

function showMenu() {
    return show(loadMenuScreen(context, startBattle));
}

function startBattle(battle: BattleId) {
    screen?.dispose();
    screen = createBattleScreen(context, stage, {
        battle,
        onRestart: () => startBattle(battle),
        onExit: () => void showMenu(),
    });
}

const menuLoading = loadMenuScreen(context, startBattle);
const sfxLoading = sfx.load();
const stage = await createBattleStage(context, setLoadPhase);
const menuShowing = show(menuLoading);
await Promise.all([menuShowing, preloadIcons(), sfxLoading]);
await whenSceneReady(scene);
finishLoading();

document.addEventListener('visibilitychange', () => sfx.setPaused(document.hidden));

startLoop(engine, {
    tick: (deltaTime) => {
        if (!document.hidden) {
            screen?.tick(deltaTime);
        }
    },
    render: (alpha, deltaTime) => {
        screen?.render(alpha, deltaTime);
        scene.render();
        updateFps(deltaTime);
    },
});
