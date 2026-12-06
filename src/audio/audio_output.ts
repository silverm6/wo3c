export type AudioOutput = ReturnType<typeof createAudioOutput>;

export function createAudioOutput() {
    const volumeGlide = 0.015;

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
            context.resume();
        }
    }

    function setVolume(volume: number) {
        const gain = sliderToGain(volume);
        master.gain.setTargetAtTime(gain, context.currentTime, volumeGlide);
    }

    window.addEventListener('pointerdown', resumeIfSuspended);
    window.addEventListener('keydown', resumeIfSuspended);

    return { context, master, setVolume };
}

// Ears hear volume unevenly, so squaring makes each part of the slider change loudness by a similar amount.
// Full volume stops at 0.4 to leave room before many sounds playing at once add up and distort.
function sliderToGain(sliderPosition: number) {
    const fullVolumeGain = 0.4;

    const sliderSquared = sliderPosition * sliderPosition;

    return sliderSquared * fullVolumeGain;
}
