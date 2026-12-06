import type { AudioOutput } from './audio_output';

export function createMusic(output: AudioOutput) {
    const trackFiles = import.meta.glob<string>('../../assets/music/*.mp3', {
        eager: true,
        import: 'default',
        query: '?url',
    });
    const trackUrls = Object.values(trackFiles);

    const { context } = output;

    const element = new Audio();
    const source = new MediaElementAudioSourceNode(context, { mediaElement: element });
    const bus = new GainNode(context, { gain: 0.5 });
    source.connect(bus).connect(output.master);

    let trackIndex = Math.floor(Math.random() * trackUrls.length);

    function playNext() {
        trackIndex = (trackIndex + 1) % trackUrls.length;
        element.src = trackUrls[trackIndex]!;
        element.play();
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
