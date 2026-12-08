import { createSignal } from 'solid-js';
import type { AudioOutput } from './audio_output';
import { localStorageSignal } from '../util/local_storage_signal';

export type AudioSettings = ReturnType<typeof createAudioSettings>;

export function createAudioSettings(output: AudioOutput) {
    const defaultVolume = 1;

    const [savedVolume, setSavedVolume] = localStorageSignal('three-crowns.volume', defaultVolume);
    const [muted, setMuted] = createSignal(false);

    function toggleMuted() {
        if (audibleVolume() > 0) {
            setMuted(true);
            output.setVolume(0);
            return;
        }

        const saved = savedVolume();
        setVolume(saved === 0 ? defaultVolume : saved);
    }

    function setVolume(volume: number) {
        setSavedVolume(Math.min(1, Math.max(0, volume)));
        setMuted(false);
        const audible = audibleVolume();
        output.setVolume(audible);
    }

    function audibleVolume() {
        return muted() ? 0 : savedVolume();
    }

    const initialVolume = audibleVolume();
    output.setVolume(initialVolume);

    return { audibleVolume, setVolume, toggleMuted };
}
