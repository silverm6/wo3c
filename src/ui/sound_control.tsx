import './sound_control.css';
import { Show } from 'solid-js';
import { render } from 'solid-js/web';
import type { AudioSettings } from '@/audio/audio_settings';

interface SoundControlProps {
    audio: AudioSettings;
}

function SoundControl(props: SoundControlProps) {
    const silent = () => props.audio.level() === 0;

    return (
        <div class="sound-control">
            <input
                class="sound-slider"
                type="range"
                min="0"
                max="1"
                step="0.05"
                aria-label="Volume"
                value={props.audio.level()}
                onInput={(event) => props.audio.setVolume(event.currentTarget.valueAsNumber)}
                onChange={() => props.audio.preview()}
            />
            <button
                class="sound-mute"
                type="button"
                aria-label={silent() ? 'Unmute' : 'Mute'}
                aria-pressed={silent()}
                onClick={() => props.audio.toggleMuted()}
            >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path class="sound-speaker" d="M3 9v6h4l5 4V5L7 9H3z" />
                    <Show when={silent()} fallback={<path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" />}>
                        <path d="M16 9l6 6M22 9l-6 6" />
                    </Show>
                </svg>
            </button>
        </div>
    );
}

export function mountSoundControl(root: HTMLElement, audio: AudioSettings) {
    render(() => <SoundControl audio={audio} />, root);
}
