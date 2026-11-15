export type SoundId =
    | 'hit'
    | 'crit'
    | 'hurt'
    | 'death'
    | 'bossDeath'
    | 'squadDeath'
    | 'pickup'
    | 'chest'
    | 'levelUp'
    | 'lifeLost';

const MASTER_VOLUME = 0.4;
const SILENT = 0.001;
const NOISE_SECONDS = 2;
const PICKUP_STREAK_WINDOW = 0.5;
const PICKUP_STREAK_MAX = 12;
const MIN_GAP: Record<SoundId, number> = {
    hit: 0.06,
    crit: 0.08,
    hurt: 0.12,
    death: 0.07,
    bossDeath: 0,
    squadDeath: 0.15,
    pickup: 0.04,
    chest: 0,
    levelUp: 0,
    lifeLost: 0,
};

export function createSfx() {
    const context = new AudioContext();
    const master = context.createGain();
    master.gain.value = MASTER_VOLUME;
    master.connect(context.createDynamicsCompressor()).connect(context.destination);

    const noiseBuffer = context.createBuffer(1, context.sampleRate * NOISE_SECONDS, context.sampleRate);
    const samples = noiseBuffer.getChannelData(0);
    for (let index = 0; index < samples.length; index++) {
        samples[index] = Math.random() * 2 - 1;
    }

    const lastPlayed = new Map<SoundId, number>();
    let pickupStreak = 0;

    function fadeOut(start: number, duration: number, volume: number) {
        const gain = context.createGain();
        gain.gain.setValueAtTime(volume, start);
        gain.gain.exponentialRampToValueAtTime(SILENT, start + duration);
        gain.connect(master);

        return gain;
    }

    function tone(type: OscillatorType, from: number, to: number, duration: number, volume: number, delay = 0) {
        const start = context.currentTime + delay;
        const oscillator = context.createOscillator();
        oscillator.type = type;
        oscillator.frequency.setValueAtTime(from, start);
        oscillator.frequency.exponentialRampToValueAtTime(to, start + duration);
        oscillator.connect(fadeOut(start, duration, volume));
        oscillator.start(start);
        oscillator.stop(start + duration);
    }

    function noise(from: number, to: number, duration: number, volume: number) {
        const start = context.currentTime;
        const source = context.createBufferSource();
        source.buffer = noiseBuffer;
        const filter = context.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(from, start);
        filter.frequency.exponentialRampToValueAtTime(to, start + duration);
        source.connect(filter).connect(fadeOut(start, duration, volume));
        source.start(start, Math.random() * (noiseBuffer.duration - duration), duration);
    }

    function chime(notes: number[], spacing: number, duration: number, volume: number) {
        notes.forEach((note, index) => {
            tone('triangle', note, note, duration, volume, index * spacing);
            tone('sine', note * 2, note * 2, duration, volume / 2, index * spacing);
        });
    }

    const sounds: Record<SoundId, () => void> = {
        hit() {
            const pitch = 0.85 + Math.random() * 0.3;
            noise(1800 * pitch, 400, 0.06, 0.22);
            tone('triangle', 220 * pitch, 110 * pitch, 0.06, 0.18);
        },
        crit() {
            noise(4500, 800, 0.12, 0.35);
            tone('square', 700, 350, 0.12, 0.12);
        },
        hurt() {
            const pitch = 0.9 + Math.random() * 0.2;
            tone('sawtooth', 170 * pitch, 80 * pitch, 0.1, 0.16);
        },
        death() {
            const pitch = 0.8 + Math.random() * 0.4;
            noise(900 * pitch, 120, 0.18, 0.3);
            tone('sine', 150 * pitch, 50, 0.18, 0.35);
        },
        bossDeath() {
            noise(700, 40, 1.4, 0.9);
            tone('sine', 95, 25, 1.4, 0.9);
            tone('sawtooth', 70, 30, 0.9, 0.3);
        },
        squadDeath() {
            tone('sawtooth', 320, 70, 0.35, 0.25);
            noise(1200, 200, 0.2, 0.2);
        },
        pickup() {
            const now = context.currentTime;
            const sinceLast = now - (lastPlayed.get('pickup') ?? -Infinity);
            pickupStreak = sinceLast < PICKUP_STREAK_WINDOW ? Math.min(PICKUP_STREAK_MAX, pickupStreak + 1) : 0;
            const note = 660 * 2 ** (pickupStreak / 12);
            tone('sine', note, note * 1.5, 0.09, 0.22);
        },
        chest() {
            chime([523, 659, 784, 1047, 1319], 0.06, 0.3, 0.25);
        },
        levelUp() {
            chime([392, 523, 659, 784], 0.07, 0.35, 0.28);
        },
        lifeLost() {
            tone('sawtooth', 220, 55, 0.7, 0.45);
            noise(500, 60, 0.7, 0.5);
        },
    };

    function play(id: SoundId) {
        if (context.state === 'suspended') {
            void context.resume();
            return;
        }

        const now = context.currentTime;
        if (now - (lastPlayed.get(id) ?? -Infinity) < MIN_GAP[id]) {
            return;
        }

        sounds[id]();
        lastPlayed.set(id, now);
    }

    function dispose() {
        void context.close();
    }

    return { play, dispose };
}

export type Sfx = ReturnType<typeof createSfx>;
