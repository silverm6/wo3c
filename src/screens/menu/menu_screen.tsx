import { mountUi } from '../../ui/mount_ui';
import type { ScreenContext } from '../../engine/screen';
import { loadMenuBackdrop } from './backdrop';
import { MainMenu } from './main_menu';
import type { BattleId } from '../../rulebook/battles';

export async function loadMenuScreen(context: ScreenContext, onPlay: (battle: BattleId) => void) {
    const startBackdrop = await loadMenuBackdrop(context);

    return () => {
        const backdrop = startBackdrop();
        const unmount = mountUi(context.uiRoot, () => <MainMenu sfx={context.sfx} onPlay={onPlay} />);

        return {
            tick: backdrop.tick,
            render: backdrop.render,
            dispose() {
                unmount();
                backdrop.dispose();
            },
        };
    };
}
