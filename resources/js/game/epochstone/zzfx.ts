/**
 * A small ZzFX-style sound generator: every sound is a short buffer built from a few numbers,
 * no audio files. Parameters follow the ZzFX order (a subset of it). The AudioContext is created
 * on the first user gesture (unlockAudio), browsers do not allow it earlier.
 */
let ctx: AudioContext | null = null;

type AudioCtor = typeof AudioContext;

export function unlockAudio(): void {
    if (typeof window === 'undefined') {
        return;
    }
    if (!ctx) {
        const Ctor: AudioCtor | undefined =
            window.AudioContext ??
            (window as unknown as { webkitAudioContext?: AudioCtor })
                .webkitAudioContext;
        if (!Ctor) {
            return;
        }
        try {
            ctx = new Ctor();
        } catch {
            return;
        }
    }
    if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => undefined);
    }
}

export function audioReady(): boolean {
    return ctx !== null && ctx.state === 'running';
}

const RATE = 44100;
const TAU = Math.PI * 2;

/**
 * zzfx(volume, randomness, frequency, attack, sustain, release, shape, shapeCurve, slide,
 *      deltaSlide, pitchJump, pitchJumpTime, noise, decay, sustainVolume)
 * shape: 0 sine, 1 triangle, 2 saw, 3 tan, 4 noise.
 */
export function zzfx(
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
    noise = 0,
    decay = 0,
    sustainVolume = 1,
): void {
    if (!ctx || ctx.state !== 'running') {
        return;
    }
    const a = Math.floor(attack * RATE) + 9;
    const d = Math.floor(decay * RATE);
    const s = Math.floor(sustain * RATE);
    const r = Math.max(1, Math.floor(release * RATE));
    const length = a + d + s + r;
    const buffer = ctx.createBuffer(1, length, RATE);
    const data = buffer.getChannelData(0);

    let f =
        (frequency * (1 + randomness * (2 * Math.random() - 1)) * TAU) / RATE;
    let sl = (slide * 500 * TAU) / RATE / RATE;
    const dsl = (deltaSlide * 500 * TAU) / RATE ** 3;
    const jump = (pitchJump * TAU) / RATE;
    const jumpAt = Math.floor(pitchJumpTime * RATE);
    let phase = 0;
    const gain = volume * 0.3;

    for (let i = 0; i < length; i++) {
        const p = (((phase / TAU) % 1) + 1) % 1;
        let w: number;
        switch (shape) {
            case 1:
                w = 1 - 4 * Math.abs(Math.round(p) - p);
                break;
            case 2:
                w = 1 - 2 * p;
                break;
            case 3:
                w = Math.max(-1, Math.min(1, Math.tan(phase)));
                break;
            case 4:
                w = Math.random() * 2 - 1;
                break;
            default:
                w = Math.sin(phase);
        }
        w = Math.sign(w) * Math.abs(w) ** shapeCurve;
        const env =
            i < a
                ? i / a
                : i < a + d
                  ? 1 - ((i - a) / Math.max(1, d)) * (1 - sustainVolume)
                  : i < a + d + s
                    ? sustainVolume
                    : ((length - i) / r) * sustainVolume;
        data[i] = w * env * gain;

        sl += dsl;
        f += sl;
        if (jumpAt > 0 && i === jumpAt) {
            f += jump;
        }
        phase += f + f * noise * Math.sin(i ** 5);
    }

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    source.start();
}
