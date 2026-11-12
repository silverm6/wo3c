import { render } from 'solid-js/web';
import type { ScreenContext } from '@/engine/screen';
import { createMenuBackdrop } from '@/screens/menu/backdrop';
import { MainMenu } from '@/screens/menu/main_menu';

export async function createMenuScreen(context: ScreenContext, onPlay: () => void) {
    const backdrop = await createMenuBackdrop(context);
    await context.scene.whenReadyAsync();

    const unmount = render(() => <MainMenu onPlay={onPlay} />, context.ui);

    return {
        tick: backdrop.tick,
        render: backdrop.render,
        dispose() {
            unmount();
            backdrop.dispose();
        },
    };
}
