import { Scene } from '@babylonjs/core/scene';
import { mountLoadingScreen } from './ui/loading_screen';
import { createBattleScreen } from './screens/battle/battle_screen';
import { createBattleStage } from './screens/battle/battle_stage';
import { createUnitLoader } from './render/unit_loader';
import { createUnitPool } from './render/unit_views';
import { createEngine } from './engine/create_engine';
import { startFixedStepLoop } from './engine/loop';
import type { Screen, ScreenContext } from './engine/screen';
import { loadMenuArmies } from './screens/menu/backdrop';
import { createMenuScreen } from './screens/menu/menu_screen';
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
const hudRoot = document.getElementById('hud')!;
const loading = mountLoadingScreen(hudRoot);
const loadUnit = createUnitLoader(scene, loading.setProgress);
const screenContext: ScreenContext = {
    scene,
    uiRoot: document.getElementById('ui')!,
    loadUnit,
    unitPool: createUnitPool(scene),
    sfx,
};
const updateFps = mountFpsDisplay(hudRoot);
const audioSettings = createAudioSettings(audioOutput);
mountSoundControl(hudRoot, audioSettings);

let screen: Screen | undefined;

function showMenu() {
    screen?.dispose();
    screen = createMenuScreen(screenContext, menuArmies, startBattle);
}

function startBattle() {
    screen?.dispose();
    screen = createBattleScreen(screenContext, battleStage, { onRestart: startBattle, onExit: showMenu });
}

const menuArmiesLoading = loadMenuArmies(loadUnit);
const sfxLoading = sfx.load();
const battleStage = await createBattleStage(screenContext, loading.setPhase);
const menuArmies = await menuArmiesLoading;
showMenu();
await sfxLoading;
await scene.whenReadyAsync();
loading.finish();

createMusic(audioOutput);
document.addEventListener('visibilitychange', () => audioOutput.setPaused(document.hidden));

startFixedStepLoop(engine, {
    tick: (deltaTime) => screen?.tick(deltaTime),
    render: (interpolation, deltaTime) => {
        screen?.render(interpolation, deltaTime);
        scene.render();
        updateFps(deltaTime);
    },
});
