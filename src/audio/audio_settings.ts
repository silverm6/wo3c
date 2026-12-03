import { createSignal } from 'solid-js';
import type { Sfx } from './sfx';
import { localStorageSignal } from '../util/local_storage_signal';

const DEFAULT_VOLUME = 1;

export function createAudioSettings(sfx: Sfx) {
    const [savedVolume, setSavedVolume] = localStorageSignal('three-crowns.volume', DEFAULT_VOLUME);
    const [muted, setMuted] = createSignal(true);

    function audibleVolume() {
        return muted() ? 0 : savedVolume();
    }

    function setVolume(volume: number) {
        setSavedVolume(Math.min(1, Math.max(0, volume)));
        setMuted(false);
        sfx.setVolume(audibleVolume());
    }

    function toggleMuted() {
        if (audibleVolume() > 0) {
            setMuted(true);
            sfx.setVolume(0);
            return;
        }

        setVolume(savedVolume() === 0 ? DEFAULT_VOLUME : savedVolume());
    }

    sfx.setVolume(audibleVolume());

    return { audibleVolume, setVolume, toggleMuted };
}

export type AudioSettings = ReturnType<typeof createAudioSettings>;
