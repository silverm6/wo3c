import '@fontsource/marcellus/400.css';
import '@fontsource/cinzel-decorative/700.css';
import './main_menu.css';
import { createSignal, onCleanup } from 'solid-js';

const FADE_MS = 700;

interface MainMenuProps {
  onPlay: () => void;
}

export function MainMenu(props: MainMenuProps) {
  const [leaving, setLeaving] = createSignal(false);
  let fade: ReturnType<typeof setTimeout> | undefined;

  onCleanup(() => clearTimeout(fade));

  function play() {
    setLeaving(true);
    fade = setTimeout(props.onPlay, FADE_MS);
  }

  return (
    <div id="menu" classList={{ leaving: leaving() }}>
      <div class="menu-glow" />
      <header class="menu-title">
        <h1 class="menu-logo">
          <span class="menu-logo-pre">War of the</span>
          <span class="menu-logo-main" data-text="Three Crowns">
            <span>Three Crowns</span>
          </span>
        </h1>
        <div class="menu-divider">
          <span />
        </div>
      </header>
      <nav class="menu-actions">
        <button id="play" type="button" disabled={leaving()} onClick={play}>
          <span>Play</span>
        </button>
      </nav>
      <div class="menu-curtain" />
    </div>
  );
}
