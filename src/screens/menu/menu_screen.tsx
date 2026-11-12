import { mountUi } from '@/ui/mount_ui';
import type { ScreenContext } from '@/engine/screen';
import { createMenuBackdrop } from '@/screens/menu/backdrop';
import { MainMenu } from '@/screens/menu/main_menu';

export async function createMenuScreen(context: ScreenContext, onPlay: () => void) {
    const backdrop = await createMenuBackdrop(context);
    await context.scene.whenReadyAsync();

    const unmount = mountUi(context.ui, () => <MainMenu onPlay={onPlay} />);

    return {
        tick: backdrop.tick,
        render: backdrop.render,
        dispose() {
            unmount();
            backdrop.dispose();
        },
    };
}
