import '@fontsource/cinzel/600.css';
import '@fontsource/cinzel/700.css';
import '@fontsource/cinzel-decorative/700.css';
import './main_menu.css';

const FADE_MS = 700;

export function createMainMenu() {
  const menu = document.getElementById('menu')!;
  const play = document.getElementById('play')!;

  function reveal() {
    menu.classList.add('ready');
  }

  const played = new Promise<void>((resolve) => {
    play.addEventListener(
      'click',
      () => {
        menu.classList.add('leaving');
        setTimeout(() => {
          menu.hidden = true;
          resolve();
        }, FADE_MS);
      },
      { once: true },
    );
  });

  return { reveal, played };
}
