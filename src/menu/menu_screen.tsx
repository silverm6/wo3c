import { render } from 'solid-js/web';
import type { ScreenContext } from '@/engine/screen';
import { createMenuBackdrop } from '@/menu/backdrop';
import { MainMenu } from '@/menu/main_menu';

export async function createMenuScreen(context: ScreenContext, onPlay: () => void) {
  const backdrop = await createMenuBackdrop(context);
  await context.scene.whenReadyAsync();

  const root = document.getElementById('ui')!;
  const unmount = render(() => <MainMenu onPlay={onPlay} />, root);

  return {
    tick: backdrop.tick,
    render: backdrop.render,
    dispose() {
      unmount();
      backdrop.dispose();
    },
  };
}
