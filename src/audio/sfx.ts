interface Sound {
    volume: number;
    minGap: number;
    pitchSpread: number;
}

const sounds = {
    bladeHit: { volume: 0.35, minGap: 0.06, pitchSpread: 0.12 },
    axeHit: { volume: 0.35, minGap: 0.08, pitchSpread: 0.12 },
    clubHit: { volume: 0.4, minGap: 0.08, pitchSpread: 0.12 },
    clawHit: { volume: 0.3, minGap: 0.08, pitchSpread: 0.15 },
    arrowShot: { volume: 0.3, minGap: 0.06, pitchSpread: 0.12 },
    arrowHit: { volume: 0.35, minGap: 0.06, pitchSpread: 0.12 },
    glaiveShot: { volume: 0.35, minGap: 0.08, pitchSpread: 0.1 },
    hammerShot: { volume: 0.4, minGap: 0.1, pitchSpread: 0.08 },
    hammerHit: { volume: 0.4, minGap: 0.1, pitchSpread: 0.08 },
    boulderShot: { volume: 0.45, minGap: 0.1, pitchSpread: 0.08 },
    boulderHit: { volume: 0.55, minGap: 0.1, pitchSpread: 0.08 },
    frostHit: { volume: 0.4, minGap: 0.1, pitchSpread: 0.08 },
    crit: { volume: 0.6, minGap: 0.08, pitchSpread: 0.08 },
    ghoulDeath: { volume: 0.5, minGap: 0.07, pitchSpread: 0.15 },
    peonDeath: { volume: 0.5, minGap: 0.07, pitchSpread: 0.15 },
    gruntDeath: { volume: 0.5, minGap: 0.07, pitchSpread: 0.15 },
    raiderDeath: { volume: 0.5, minGap: 0.07, pitchSpread: 0.15 },
    taurenDeath: { volume: 0.6, minGap: 0.1, pitchSpread: 0.12 },
    abominationDeath: { volume: 0.55, minGap: 0.1, pitchSpread: 0.12 },
    frostWyrmDeath: { volume: 0.6, minGap: 0.15, pitchSpread: 0.08 },
    gryphonRiderDeath: { volume: 0.6, minGap: 0.1, pitchSpread: 0.12 },
    archerDeath: { volume: 0.6, minGap: 0.07, pitchSpread: 0.15 },
    skeletonDeath: { volume: 0.5, minGap: 0.07, pitchSpread: 0.15 },
    gargoyleDeath: { volume: 0.5, minGap: 0.07, pitchSpread: 0.15 },
    headhunterDeath: { volume: 0.5, minGap: 0.07, pitchSpread: 0.15 },
    kodoDeath: { volume: 0.6, minGap: 0.1, pitchSpread: 0.12 },
    wyvernRiderDeath: { volume: 0.5, minGap: 0.07, pitchSpread: 0.15 },
    gnollDeath: { volume: 0.5, minGap: 0.07, pitchSpread: 0.15 },
    murlocDeath: { volume: 0.5, minGap: 0.07, pitchSpread: 0.15 },
    centaurDeath: { volume: 0.5, minGap: 0.07, pitchSpread: 0.15 },
    ogreDeath: { volume: 0.6, minGap: 0.1, pitchSpread: 0.12 },
    satyrDeath: { volume: 0.5, minGap: 0.07, pitchSpread: 0.15 },
    spiderDeath: { volume: 0.5, minGap: 0.07, pitchSpread: 0.15 },
    felhoundDeath: { volume: 0.5, minGap: 0.07, pitchSpread: 0.15 },
    infernalDeath: { volume: 0.6, minGap: 0.1, pitchSpread: 0.12 },
    doomGuardDeath: { volume: 0.6, minGap: 0.1, pitchSpread: 0.12 },
    rockGolemDeath: { volume: 0.6, minGap: 0.1, pitchSpread: 0.12 },
    myrmidonDeath: { volume: 0.6, minGap: 0.1, pitchSpread: 0.12 },
    pitLordDeath: { volume: 1, minGap: 0, pitchSpread: 0 },
    lichKingDeath: { volume: 1, minGap: 0, pitchSpread: 0 },
    demonLordDeath: { volume: 1, minGap: 0, pitchSpread: 0 },
    footmanDeath: { volume: 0.8, minGap: 0.15, pitchSpread: 0.05 },
    knightDeath: { volume: 0.8, minGap: 0.15, pitchSpread: 0.05 },
    entDeath: { volume: 0.8, minGap: 0.15, pitchSpread: 0.05 },
    huntressDeath: { volume: 0.8, minGap: 0.15, pitchSpread: 0.05 },
    mountainGiantDeath: { volume: 0.8, minGap: 0.15, pitchSpread: 0.05 },
    xpPickup: { volume: 0.3, minGap: 0.04, pitchSpread: 0 },
    chest: { volume: 2.5, minGap: 0, pitchSpread: 0 },
    levelUp: { volume: 0.8, minGap: 0, pitchSpread: 0 },
    gate: { volume: 0.8, minGap: 0, pitchSpread: 0 },
    defeat: { volume: 1, minGap: 0, pitchSpread: 0 },
    start: { volume: 0.8, minGap: 0, pitchSpread: 0 },
} satisfies { [key: string]: Sound };
export type SoundId = keyof typeof sounds;

const SOUNDS: { [Key in SoundId]: Sound } = sounds;
const SOUND_IDS = Object.keys(sounds) as SoundId[];
const SOUND_FILE_URLS = soundFileUrlsById(
    import.meta.glob<string>('../../assets/sfx/*/*.wav', { eager: true, import: 'default', query: '?url' }),
);

const FULL_GAIN = 0.4;
const VOLUME_GLIDE = 0.015;
const XP_PICKUP_STREAK_WINDOW = 0.5;
const XP_PICKUP_STREAK_MAX = 12;

function isSoundId(name: string): name is SoundId {
    return Object.hasOwn(sounds, name);
}

function soundFileUrlsById(files: { [path: string]: string }) {
    const emptyEntries = SOUND_IDS.map((id): [SoundId, string[]] => [id, []]);
    const urls = new Map(emptyEntries);
    for (const [path, url] of Object.entries(files)) {
        const folder = path.split('/').at(-2)!;
        if (!isSoundId(folder)) {
            throw new Error(`Sound file ${path} is in folder ${folder}, which isn't the name of any sound`);
        }

        urls.get(folder)!.push(url);
    }

    const missing = SOUND_IDS.filter((id) => urls.get(id)!.length === 0);
    if (missing.length > 0) {
        throw new Error(`No sound files for ${missing.join(', ')}`);
    }

    return urls;
}

export function createSfx() {
    const context = new AudioContext();
    const master = new GainNode(context, { gain: 0 });
    const compressor = new DynamicsCompressorNode(context);
    master.connect(compressor).connect(context.destination);

    const soundBuffers = new Map<SoundId, AudioBuffer[]>();
    const lastPlayed = new Map<SoundId, number>();
    let xpPickupStreak = 0;
    let paused = false;

    async function decode(url: string) {
        const response = await fetch(url);
        const bytes = await response.arrayBuffer();

        return context.decodeAudioData(bytes);
    }

    async function loadSound(id: SoundId, urls: string[]) {
        const decoding = urls.map(decode);
        const buffers = await Promise.all(decoding);
        soundBuffers.set(id, buffers);
    }

    async function load() {
        const loading = [...SOUND_FILE_URLS].map(([id, urls]) => loadSound(id, urls));
        await Promise.all(loading);
    }

    // XP pickups in quick succession each play one semitone higher, up to an octave, so collecting
    // a trail of orbs plays a rising scale. A pause longer than the window resets it to normal pitch.
    function advanceXpPickupPitch(sinceLastXpPickup: number) {
        const continuesStreak = sinceLastXpPickup < XP_PICKUP_STREAK_WINDOW;
        xpPickupStreak = continuesStreak ? Math.min(XP_PICKUP_STREAK_MAX, xpPickupStreak + 1) : 0;

        return 2 ** (xpPickupStreak / 12);
    }

    // Every other sound plays at a slightly random pitch so repeated hits don't sound identical.
    function randomPitch(id: SoundId) {
        const offset = Math.random() * 2 - 1;

        return 1 + offset * SOUNDS[id].pitchSpread;
    }

    function start(id: SoundId) {
        const { volume, minGap } = SOUNDS[id];
        const buffers = soundBuffers.get(id);
        const now = context.currentTime;
        const sinceLast = now - (lastPlayed.get(id) ?? -Infinity);
        if (!buffers || sinceLast < minGap) {
            return;
        }

        const buffer = buffers[Math.floor(Math.random() * buffers.length)]!;
        const playbackRate = id === 'xpPickup' ? advanceXpPickupPitch(sinceLast) : randomPitch(id);
        const source = new AudioBufferSourceNode(context, { buffer, playbackRate });
        const gain = new GainNode(context, { gain: volume });
        source.connect(gain).connect(master);
        source.start();
        lastPlayed.set(id, now);
    }

    function play(id: SoundId) {
        if (paused) {
            return;
        }
        if (context.state === 'suspended') {
            void context.resume().then(() => start(id));
            return;
        }

        start(id);
    }

    function setVolume(volume: number) {
        master.gain.setTargetAtTime(FULL_GAIN * volume ** 2, context.currentTime, VOLUME_GLIDE);
    }

    function setPaused(next: boolean) {
        paused = next;
        void (paused ? context.suspend() : context.resume());
    }

    return { load, play, setVolume, setPaused };
}

export type Sfx = ReturnType<typeof createSfx>;
