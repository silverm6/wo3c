export type AudioOutput = ReturnType<typeof createAudioOutput>;

const FULL_VOLUME_GAIN = 0.4;
const VOLUME_GLIDE = 0.015;

export function createAudioOutput() {
    const context = new AudioContext();
    const master = new GainNode(context, { gain: 0 });
    // Stops clipping when many sounds play at once.
    const limiter = new DynamicsCompressorNode(context, {
        threshold: -6,
        knee: 0,
        ratio: 20,
        attack: 0.001,
        release: 0.1,
    });
    master.connect(limiter).connect(context.destination);

    // Browsers create the context suspended until the user interacts with the page (autoplay policy),
    // and only a resume() called from inside a click or key press handler can start it.
    function resumeIfSuspended() {
        if (context.state === 'suspended') {
            void context.resume();
        }
    }

    function setVolume(volume: number) {
        const gain = sliderToGain(volume);
        master.gain.setTargetAtTime(gain, context.currentTime, VOLUME_GLIDE);
    }

    window.addEventListener('pointerdown', resumeIfSuspended);
    window.addEventListener('keydown', resumeIfSuspended);

    return { context, master, setVolume };
}

// Ears hear volume unevenly, so squaring makes each part of the slider change loudness by a similar amount.
// Full volume stops at 0.4 to leave room before many sounds playing at once add up and distort.
function sliderToGain(sliderPosition: number) {
    const sliderSquared = sliderPosition * sliderPosition;

    return sliderSquared * FULL_VOLUME_GAIN;
}
