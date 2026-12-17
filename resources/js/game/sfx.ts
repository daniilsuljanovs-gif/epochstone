/**
 * Short game sounds made in code, ZzFX style: every sound is a list of ZzFX parameters that
 * is rendered once into an audio buffer. No audio files.
 *
 * One AudioContext, created only after the first user gesture (browsers block audio before
 * it). Sound on/off is kept in localStorage ('game.sound'), on by default. Volume is low.
 */

/**
 * ZzFX parameters, in ZzFX order: volume, randomness, frequency, attack, sustain, release,
 * shape (0 sin, 1 triangle, 2 saw, 3 tan, 4 noise-ish), shapeCurve, slide, deltaSlide,
 * pitchJump, pitchJumpTime, repeatTime, noise, modulation, bitCrush, delay, sustainVolume,
 * decay, tremolo.
 */
type ZzfxParams = number[];

const SOUNDS = {
    shot: [0.35, 0.05, 880, 0, 0.01, 0.05, 2, 1.5, -40],
    hit: [0.3, 0.1, 320, 0, 0, 0.04, 4, 1, 0, 0, 0, 0, 0, 2],
    enemyDown: [0.5, 0.1, 160, 0, 0.02, 0.18, 4, 1.5, -5, 0, 0, 0, 0, 1.2],
    pickup: [0.3, 0, 1250, 0, 0.02, 0.06, 0, 1, 0, 0, 420, 0.03],
    playerHit: [0.6, 0.1, 130, 0, 0.05, 0.2, 3, 2, -10, 0, 0, 0, 0, 0.8],
    waveStart: [0.45, 0, 440, 0.02, 0.1, 0.2, 1, 1, 0, 0, 220, 0.08],
    boss: [
        0.7, 0, 70, 0.05, 0.4, 0.6, 2, 1, 2, 0, 0, 0, 0.15, 0, 0, 0, 0, 1, 0,
        0.5,
    ],
    extraLife: [0.5, 0, 520, 0.02, 0.15, 0.3, 0, 1, 0, 0, 260, 0.06, 0.12],
    gameOver: [0.6, 0, 300, 0.02, 0.3, 0.6, 2, 1, -2],
    purchase: [0.45, 0, 780, 0, 0.05, 0.12, 0, 1, 0, 0, 600, 0.04],
} satisfies Record<string, ZzfxParams>;

export type SoundName = keyof typeof SOUNDS;

/** Master volume over every sound (ZzFX volume 1 is loud). */
const MASTER = 0.25;
const STORAGE_KEY = 'game.sound';

/** Renders ZzFX parameters into samples (own compact port of the ZzFX generator). */
function render(params: ZzfxParams, rate: number): Float32Array {
    let [
        volume = 1,
        randomness = 0.05,
        frequency = 220,
        attack = 0,
        sustain = 0,
        release = 0.1,
        shape = 0,
        shapeCurve = 1,
        slide = 0,
        deltaSlide = 0,
        pitchJump = 0,
        pitchJumpTime = 0,
        repeatTime = 0,
        noise = 0,
        modulation = 0,
        bitCrush = 0,
        delay = 0,
        sustainVolume = 1,
        decay = 0,
        tremolo = 0,
    ] = params;
    const PI2 = Math.PI * 2;
    const sign = (v: number) => (v < 0 ? -1 : 1);

    slide *= (500 * PI2) / rate / rate;
    const startSlide = slide;
    frequency *=
        ((1 + randomness * 2 * Math.random() - randomness) * PI2) / rate;
    let startFrequency = frequency;
    attack = attack * rate + 9;
    decay *= rate;
    sustain *= rate;
    release *= rate;
    delay *= rate;
    deltaSlide *= (500 * PI2) / rate ** 3;
    modulation *= PI2 / rate;
    pitchJump *= PI2 / rate;
    pitchJumpTime *= rate;
    repeatTime = (repeatTime * rate) | 0;
    const crush = (bitCrush * 100) | 0;

    const length = (attack + decay + sustain + release + delay) | 0;
    const out = new Float32Array(length);
    let t = 0;
    let tm = 0;
    let j = 1;
    let r = 0;
    let c = 0;
    let s = 0;

    for (let i = 0; i < length; i++) {
        if (crush === 0 || ++c % crush === 0) {
            const phase = t % PI2;
            s =
                shape === 0
                    ? Math.sin(t)
                    : shape === 1
                      ? 1 - 4 * Math.abs(Math.round(t / PI2) - t / PI2)
                      : shape === 2
                        ? 1 - (((((2 * t) / PI2) % 2) + 2) % 2)
                        : shape === 3
                          ? Math.max(Math.min(Math.tan(t), 1), -1)
                          : Math.sin(phase ** 3);
            const envelope =
                i < attack
                    ? i / attack
                    : i < attack + decay
                      ? 1 - ((i - attack) / decay) * (1 - sustainVolume)
                      : i < attack + decay + sustain
                        ? sustainVolume
                        : i < length - delay
                          ? ((length - i - delay) / release) * sustainVolume
                          : 0;
            s =
                (repeatTime
                    ? 1 - tremolo + tremolo * Math.sin((PI2 * i) / repeatTime)
                    : 1) *
                sign(s) *
                Math.abs(s) ** shapeCurve *
                volume *
                envelope;
            if (delay) {
                const back = i - delay < 0 ? 0 : out[(i - delay) | 0];
                s =
                    s / 2 +
                    ((i < length - delay ? 1 : (length - i) / delay) * back) /
                        2;
            }
        }
        out[i] = s;

        frequency += slide += deltaSlide;
        const f = frequency * Math.cos(modulation * tm++);
        t += f - f * noise * (1 - (((Math.sin(i) + 1) * 1e9) % 2));
        if (j && ++j > pitchJumpTime) {
            frequency += pitchJump;
            startFrequency += pitchJump;
            j = 0;
        }
        if (repeatTime && ++r % repeatTime === 0) {
            frequency = startFrequency;
            slide = startSlide;
            j = j || 1;
        }
    }

    return out;
}

let context: AudioContext | null = null;
let master: GainNode | null = null;
let unlocked = false;
const buffers = new Map<SoundName, AudioBuffer>();
const listeners = new Set<(on: boolean) => void>();

function readEnabled(): boolean {
    try {
        return window.localStorage.getItem(STORAGE_KEY) !== 'off';
    } catch {
        return true;
    }
}

let enabled = typeof window === 'undefined' ? true : readEnabled();

/** Creates (or resumes) the audio context. Call from a user gesture. */
export function unlockAudio(): void {
    if (typeof window === 'undefined') {
        return;
    }
    unlocked = true;
    if (!enabled) {
        return;
    }
    try {
        if (!context) {
            const Ctx =
                window.AudioContext ??
                (
                    window as unknown as {
                        webkitAudioContext?: typeof AudioContext;
                    }
                ).webkitAudioContext;
            if (!Ctx) {
                return;
            }
            context = new Ctx();
            master = context.createGain();
            master.gain.value = MASTER;
            master.connect(context.destination);
        }
        if (context.state === 'suspended') {
            void context.resume();
        }
    } catch {
        context = null;
    }
}

if (typeof window !== 'undefined') {
    const onGesture = () => {
        unlockAudio();
        window.removeEventListener('pointerdown', onGesture);
        window.removeEventListener('keydown', onGesture);
    };
    window.addEventListener('pointerdown', onGesture);
    window.addEventListener('keydown', onGesture);
}

/** Plays a named sound if sound is on and audio is unlocked; never throws. */
export function sfx(name: SoundName): void {
    if (!enabled || !unlocked) {
        return;
    }
    if (!context) {
        unlockAudio();
    }
    if (!context || !master || context.state !== 'running') {
        return;
    }
    try {
        let buffer = buffers.get(name);
        if (!buffer) {
            const samples = render(SOUNDS[name], context.sampleRate);
            buffer = context.createBuffer(
                1,
                Math.max(1, samples.length),
                context.sampleRate,
            );
            buffer.getChannelData(0).set(samples);
            buffers.set(name, buffer);
        }
        const source = context.createBufferSource();
        source.buffer = buffer;
        source.connect(master);
        source.start();
    } catch {
        // audio is optional
    }
}

export function soundEnabled(): boolean {
    return enabled;
}

export function setSoundEnabled(on: boolean): void {
    enabled = on;
    try {
        window.localStorage.setItem(STORAGE_KEY, on ? 'on' : 'off');
    } catch {
        // private mode: keep the choice for this page only
    }
    if (on) {
        unlockAudio();
    }
    for (const listener of listeners) {
        listener(on);
    }
}

export function toggleSound(): boolean {
    setSoundEnabled(!enabled);

    return enabled;
}

/** Subscribes to sound on/off changes; returns the unsubscribe function. */
export function onSoundChange(listener: (on: boolean) => void): () => void {
    listeners.add(listener);

    return () => listeners.delete(listener);
}
