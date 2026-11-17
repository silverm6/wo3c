import type { Sfx } from '@/audio/sfx';
import { persisted } from '@/util/persisted';

const DEFAULT_VOLUME = 1;

export function createAudioSettings(sfx: Sfx) {
    const [volume, setVolumeSignal] = persisted('three-crowns.volume', DEFAULT_VOLUME);
    const [muted, setMuted] = persisted('three-crowns.muted', false);

    function level() {
        return muted() ? 0 : volume();
    }

    function setVolume(next: number) {
        setVolumeSignal(Math.min(1, Math.max(0, next)));
        setMuted(false);
        sfx.setVolume(level());
    }

    function toggleMuted() {
        if (level() > 0) {
            setMuted(true);
            sfx.setVolume(0);
            return;
        }

        setVolume(volume() === 0 ? DEFAULT_VOLUME : volume());
    }

    function preview() {
        sfx.play('pickup');
    }

    sfx.setVolume(level());

    return { level, setVolume, toggleMuted, preview };
}

export type AudioSettings = ReturnType<typeof createAudioSettings>;
