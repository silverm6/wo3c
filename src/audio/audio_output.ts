const FULL_GAIN = 0.4;
const VOLUME_GLIDE = 0.015;

export function createAudioOutput() {
    const context = new AudioContext();
    const master = new GainNode(context, { gain: 0 });
    const compressor = new DynamicsCompressorNode(context);
    master.connect(compressor).connect(context.destination);
    let paused = false;

    function isPaused() {
        return paused;
    }

    function resume() {
        if (!paused && context.state === 'suspended') {
            void context.resume();
        }
    }

    function setVolume(volume: number) {
        master.gain.setTargetAtTime(FULL_GAIN * volume ** 2, context.currentTime, VOLUME_GLIDE);
    }

    function setPaused(next: boolean) {
        paused = next;
        void (paused ? context.suspend() : context.resume());
    }

    window.addEventListener('pointerdown', resume);
    window.addEventListener('keydown', resume);

    return { context, master, isPaused, setVolume, setPaused };
}

export type AudioOutput = ReturnType<typeof createAudioOutput>;
