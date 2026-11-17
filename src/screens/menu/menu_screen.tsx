import { mountUi } from '@/ui/mount_ui';
import type { ScreenContext } from '@/engine/screen';
import { loadMenuBackdrop } from '@/screens/menu/backdrop';
import { MainMenu } from '@/screens/menu/main_menu';

export async function loadMenuScreen(context: ScreenContext, onPlay: () => void) {
    const startBackdrop = await loadMenuBackdrop(context);

    return () => {
        const backdrop = startBackdrop();
        const unmount = mountUi(context.ui, () => <MainMenu sfx={context.sfx} onPlay={onPlay} />);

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
