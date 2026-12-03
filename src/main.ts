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
import { startFixedStepLoop } from './engine/loop';
import type { Screen, ScreenContext } from './engine/screen';
import { loadMenuScreen } from './screens/menu/menu_screen';
import type { BattleId } from './rulebook/battles';
import { mountFpsDisplay } from './ui/fps_display';
import { mountSoundControl } from './ui/sound_control';
import { createAudioSettings } from './audio/audio_settings';
import { createSfx } from './audio/sfx';
import { createAudioOutput } from './audio/audio_output';
import { createMusic } from './audio/music';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const engine = createEngine(canvas);
const scene = new Scene(engine);
scene.skipPointerMovePicking = true;
scene.skipPointerDownPicking = true;
scene.skipPointerUpPicking = true;
const audioOutput = createAudioOutput();
const sfx = createSfx(audioOutput);
const [loadPhase, setLoadPhase] = createSignal<LoadPhase>('models');
const [modelsLoaded, setModelsLoaded] = createSignal(0);
const [modelsTotal, setModelsTotal] = createSignal(0);
const loadUnit = createUnitLoader(scene, (loaded, total) => {
    setModelsLoaded(loaded);
    setModelsTotal(total);
});
const screenContext: ScreenContext = {
    scene,
    uiRoot: document.getElementById('ui')!,
    loadUnit,
    unitPool: createUnitPool(scene),
    sfx,
};
const hudRoot = document.getElementById('hud')!;
const finishLoading = mountLoadingScreen(hudRoot, { phase: loadPhase, loaded: modelsLoaded, total: modelsTotal });
const updateFps = mountFpsDisplay(hudRoot);
const audioSettings = createAudioSettings(audioOutput);
mountSoundControl(hudRoot, audioSettings);

let screen: Screen | undefined;

async function showScreen(loading: Promise<() => Screen>) {
    const createScreen = await loading;
    screen?.dispose();
    screen = createScreen();
}

function showMenu() {
    return showScreen(loadMenuScreen(screenContext, startBattle));
}

function startBattle(battle: BattleId) {
    screen?.dispose();
    screen = createBattleScreen(screenContext, battleStage, {
        battle,
        onRestart: () => startBattle(battle),
        onExit: () => void showMenu(),
    });
}

const menuLoading = loadMenuScreen(screenContext, startBattle);
const sfxLoading = sfx.load();
const battleStage = await createBattleStage(screenContext, setLoadPhase);
const menuShowing = showScreen(menuLoading);
await Promise.all([menuShowing, preloadIcons(), sfxLoading]);
await whenSceneReady(scene);
finishLoading();

createMusic(audioOutput);
document.addEventListener('visibilitychange', () => audioOutput.setPaused(document.hidden));

startFixedStepLoop(engine, {
    tick: (deltaTime) => {
        if (!document.hidden) {
            screen?.tick(deltaTime);
        }
    },
    render: (interpolation, deltaTime) => {
        screen?.render(interpolation, deltaTime);
        scene.render();
        updateFps(deltaTime);
    },
});
