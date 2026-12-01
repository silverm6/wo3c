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
    pickup: { volume: 0.3, minGap: 0.04, pitchSpread: 0 },
    chest: { volume: 2.5, minGap: 0, pitchSpread: 0 },
    levelUp: { volume: 0.8, minGap: 0, pitchSpread: 0 },
    gate: { volume: 0.8, minGap: 0, pitchSpread: 0 },
    defeat: { volume: 1, minGap: 0, pitchSpread: 0 },
    start: { volume: 0.8, minGap: 0, pitchSpread: 0 },
} satisfies Record<string, Sound>;

export type SoundId = keyof typeof sounds;

const SOUNDS: Record<SoundId, Sound> = sounds;
const SOUND_IDS = Object.keys(sounds) as SoundId[];
const FILES = Object.entries(
    import.meta.glob<string>('../../assets/sfx/*.wav', { eager: true, import: 'default', query: '?url' }),
).map(([path, url]) => ({ name: path.slice(path.lastIndexOf('/') + 1, -'.wav'.length), url }));

const FULL_GAIN = 0.4;
const VOLUME_GLIDE = 0.015;
const PICKUP_STREAK_WINDOW = 0.5;
const PICKUP_STREAK_MAX = 12;

export function createSfx() {
    const context = new AudioContext();
    const master = context.createGain();
    master.gain.value = 0;
    master.connect(context.createDynamicsCompressor()).connect(context.destination);

    const takes = new Map<SoundId, AudioBuffer[]>();
    const lastPlayed = new Map<SoundId, number>();
    let pickupStreak = 0;
    let paused = false;

    async function decode(url: string) {
        const response = await fetch(url);

        return context.decodeAudioData(await response.arrayBuffer());
    }

    async function load() {
        await Promise.all(
            SOUND_IDS.map(async (id) => {
                const urls = FILES.filter(({ name }) => name === id || name.startsWith(`${id}_`));
                takes.set(id, await Promise.all(urls.map(({ url }) => decode(url))));
            }),
        );
    }

    function pitchOf(id: SoundId, sinceLast: number) {
        if (id === 'pickup') {
            pickupStreak = sinceLast < PICKUP_STREAK_WINDOW ? Math.min(PICKUP_STREAK_MAX, pickupStreak + 1) : 0;

            return 2 ** (pickupStreak / 12);
        }

        return 1 + (Math.random() * 2 - 1) * SOUNDS[id].pitchSpread;
    }

    function start(id: SoundId) {
        const { volume, minGap } = SOUNDS[id];
        const buffers = takes.get(id);
        const now = context.currentTime;
        const sinceLast = now - (lastPlayed.get(id) ?? -Infinity);
        if (!buffers || buffers.length === 0 || sinceLast < minGap) {
            return;
        }

        const source = context.createBufferSource();
        source.buffer = buffers[Math.floor(Math.random() * buffers.length)]!;
        source.playbackRate.value = pitchOf(id, sinceLast);
        const gain = context.createGain();
        gain.gain.value = volume;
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
