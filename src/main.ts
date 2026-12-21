import { Scene } from '@babylonjs/core/scene';
import { registerBuiltInLoaders } from '@babylonjs/loaders/dynamic';
import { mountLoadingScreen } from './components/loading_screen';
import { createBattleScreen } from './screens/battle/battle_screen';
import { createBattleView } from './screens/battle/scene/battle_view';
import { createUnitLoader } from './render/unit_loader';
import { createUnitCrowd } from './render/unit_crowd';
import { createContextRecovery } from './engine/context_recovery';
import { createEngine, waitForGpu } from './engine/create_engine';
import { startFixedStepLoop } from './engine/loop';
import type { Screen, ScreenContext } from './engine/screen';
import { loadMenuArmies } from './screens/menu/backdrop';
import { createMenuScreen } from './screens/menu/menu_screen';
import { mountFpsDisplay } from './components/fps_display';
import { mountSoundControl } from './components/sound_control';
import { createAudioSettings } from './audio/audio_settings';
import { createSfx } from './audio/sfx';
import { createAudioOutput } from './audio/audio_output';
import { createMusic } from './audio/music';
import { createUpdateCheck } from './util/update_check';

async function start() {
    const updateCheck = createUpdateCheck();
    updateCheck.start();

    registerBuiltInLoaders();
    const canvas = document.getElementById('game') as HTMLCanvasElement;
    const engine = createEngine(canvas);
    const scene = new Scene(engine);

    const audioOutput = createAudioOutput();
    const sfx = createSfx(audioOutput);
    const audioSettings = createAudioSettings(audioOutput);

    const hudRoot = document.getElementById('hud')!;
    let loading = mountLoadingScreen(hudRoot);
    const updateFps = mountFpsDisplay(hudRoot);
    mountSoundControl(hudRoot, audioSettings);

    const loadUnit = createUnitLoader(scene, loading.setProgress);
    const screenContext: ScreenContext = {
        scene,
        uiRoot: document.getElementById('ui')!,
        loadUnit,
        unitCrowd: createUnitCrowd(scene),
        sfx,
    };

    const menuArmiesLoading = loadMenuArmies(loadUnit);
    const battleView = await createBattleView(screenContext, loading.setPhase);
    const menuArmies = await menuArmiesLoading;

    let screen: Screen = createMenuScreen(screenContext, menuArmies, startBattle);

    function showMenu() {
        screen.dispose();
        screen = createMenuScreen(screenContext, menuArmies, startBattle);
        updateCheck.start();
    }

    function startBattle() {
        updateCheck.cancel();
        screen.dispose();
        screen = createBattleScreen(screenContext, battleView, { onRestart: startBattle, onExit: showMenu });
    }

    await scene.whenReadyAsync();
    screen.render(0, 0);
    scene.render();
    await waitForGpu(engine);
    loading.finish();

    sfx.load();
    createMusic(audioOutput);

    const recovery = createContextRecovery(scene, {
        onLost() {
            loading = mountLoadingScreen(hudRoot, 'graphicsReset');
        },
        onRecovered: () => loading.finish(),
    });

    startFixedStepLoop(engine, {
        tick(secondsSinceLastUpdate) {
            if (!recovery.recovering) {
                screen.tick(secondsSinceLastUpdate);
            }
        },
        render(interpolation, secondsSinceLastUpdate) {
            screen.render(interpolation, recovery.recovering ? 0 : secondsSinceLastUpdate);
            scene.render();
            updateFps(secondsSinceLastUpdate);
        },
    });
}

await start();
