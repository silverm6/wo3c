import type { AudioOutput } from './audio_output';

interface Track {
    element: HTMLAudioElement;
    source: MediaElementAudioSourceNode;
    fade: GainNode;
    handedOff: boolean;
}

const MUSIC_GAIN = 0.5;
const CROSSFADE = 4;
const TRACK_FILES = import.meta.glob<string>('../../assets/music/*.mp3', {
    eager: true,
    import: 'default',
    query: '?url',
});
const TRACK_URLS = Object.values(TRACK_FILES);

if (TRACK_URLS.length === 0) {
    throw new Error('No music files in assets/music');
}

function shuffled(urls: string[], previous: string | undefined) {
    const order = [...urls];
    for (let index = order.length - 1; index > 0; index--) {
        const swap = Math.floor(Math.random() * (index + 1));
        [order[index], order[swap]] = [order[swap]!, order[index]!];
    }

    if (order.length > 1 && order.at(-1) === previous) {
        [order[0], order[order.length - 1]] = [order.at(-1)!, order[0]!];
    }

    return order;
}

function ignoreInterruptedPlay(error: unknown) {
    if (!(error instanceof DOMException && error.name === 'AbortError')) {
        throw error;
    }
}

export function createMusic(output: AudioOutput) {
    const { context } = output;
    const bus = new GainNode(context, { gain: MUSIC_GAIN });
    bus.connect(output.master);
    const playing = new Set<Track>();
    let queue: string[] = [];
    let current: string | undefined;

    function nextUrl() {
        if (queue.length === 0) {
            queue = shuffled(TRACK_URLS, current);
        }

        current = queue.pop()!;

        return current;
    }

    function play(track: Track) {
        track.element.play().catch(ignoreInterruptedPlay);
    }

    function fadeOut(track: Track) {
        const gain = track.fade.gain;
        const now = context.currentTime;
        gain.cancelScheduledValues(now);
        gain.setValueAtTime(gain.value, now);
        gain.linearRampToValueAtTime(0, now + CROSSFADE);
    }

    function stop(track: Track) {
        track.element.pause();
        track.source.disconnect();
        track.fade.disconnect();
        playing.delete(track);
    }

    function startNext() {
        const element = new Audio(nextUrl());
        const source = new MediaElementAudioSourceNode(context, { mediaElement: element });
        const fade = new GainNode(context, { gain: 0 });
        source.connect(fade).connect(bus);
        fade.gain.setValueAtTime(0, context.currentTime);
        fade.gain.linearRampToValueAtTime(1, context.currentTime + CROSSFADE);
        const track: Track = { element, source, fade, handedOff: false };

        function handOff() {
            if (track.handedOff) {
                return;
            }

            track.handedOff = true;
            fadeOut(track);
            startNext();
        }

        element.addEventListener('timeupdate', () => {
            if (element.duration - element.currentTime <= CROSSFADE) {
                handOff();
            }
        });
        element.addEventListener('ended', () => {
            handOff();
            stop(track);
        });
        playing.add(track);
        play(track);
    }

    function followContext() {
        if (context.state !== 'running') {
            for (const track of playing) {
                track.element.pause();
            }

            return;
        }

        if (playing.size === 0) {
            startNext();
            return;
        }

        for (const track of playing) {
            play(track);
        }
    }

    context.addEventListener('statechange', followContext);
    followContext();
}
