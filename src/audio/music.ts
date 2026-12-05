import type { AudioOutput } from './audio_output';

const MUSIC_GAIN = 0.5;
const TRACK_FILES = import.meta.glob<string>('../../assets/music/*.mp3', {
    eager: true,
    import: 'default',
    query: '?url',
});
const TRACK_URLS = Object.values(TRACK_FILES);

export function createMusic(output: AudioOutput) {
    const { context } = output;

    const element = new Audio();
    const source = new MediaElementAudioSourceNode(context, { mediaElement: element });
    const bus = new GainNode(context, { gain: MUSIC_GAIN });
    source.connect(bus).connect(output.master);

    let trackIndex = Math.floor(Math.random() * TRACK_URLS.length);

    function playNext() {
        trackIndex = (trackIndex + 1) % TRACK_URLS.length;
        element.src = TRACK_URLS[trackIndex]!;
        void element.play();
    }

    function startOnceRunning() {
        if (context.state !== 'running') {
            return;
        }

        context.removeEventListener('statechange', startOnceRunning);
        playNext();
    }

    element.addEventListener('ended', playNext);
    context.addEventListener('statechange', startOnceRunning);
    startOnceRunning();
}
