import { mountUi } from '../../components/mount_ui';
import type { ScreenContext } from '../../engine/screen';
import { createMenuBackdrop, type LoadedArmy } from './backdrop';
import { MainMenu } from './components/main_menu';

export function createMenuScreen(context: ScreenContext, armies: LoadedArmy[], onPlay: () => void) {
    const backdrop = createMenuBackdrop(context.scene, context.unitCrowd, armies);
    const unmount = mountUi(context.uiRoot, () => <MainMenu sfx={context.sfx} onPlay={onPlay} />);

    return {
        tick: backdrop.tick,
        render: backdrop.render,
        dispose() {
            unmount();
            backdrop.dispose();
        },
    };
}
