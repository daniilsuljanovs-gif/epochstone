/**
 * Sounds of the stone. Strikes have three voices by the material of the age (wood, metal, energy).
 * The on/off choice is kept in localStorage.
 */
import type { AgeInfo } from './economy';
import { zzfx } from './zzfx';

export type SoundName = 'crack' | 'break' | 'buy' | 'event' | 'deny';

const KEY = 'epochstone.sound';

let enabled =
    typeof localStorage === 'undefined'
        ? true
        : localStorage.getItem(KEY) !== 'off';
let lastStrike = 0;

export function soundOn(): boolean {
    return enabled;
}

export function setSound(on: boolean): void {
    enabled = on;
    try {
        localStorage.setItem(KEY, on ? 'on' : 'off');
    } catch {
        // private mode: the choice lives until the page closes
    }
}

/** One strike; at most one sound every 55 ms so held strikes and the test bot stay quiet enough. */
export function strikeSound(
    material: AgeInfo['material'],
    strong = false,
): void {
    const now = performance.now();
    if (!enabled || now - lastStrike < 55) {
        return;
    }
    lastStrike = now;
    const v = strong ? 1 : 0.7;
    if (material === 'wood') {
        zzfx(v, 0.15, 150, 0, 0.01, 0.07, 1, 2, -6, 0, 0, 0, 0.8);
    } else if (material === 'metal') {
        zzfx(v * 0.6, 0.08, 780, 0, 0.015, 0.16, 0, 1.5, 0, 0, 420, 0.015, 0.1);
    } else {
        zzfx(v * 0.5, 0.08, 520, 0, 0.03, 0.12, 2, 1, -25, 0, 0, 0, 0.3);
    }
}

export function sfx(name: SoundName): void {
    if (!enabled) {
        return;
    }
    switch (name) {
        case 'crack':
            zzfx(
                1,
                0.1,
                90,
                0.005,
                0.05,
                0.35,
                4,
                1,
                -3,
                0,
                0,
                0,
                0,
                0.05,
                0.6,
            );
            break;
        case 'break':
            zzfx(1, 0.05, 70, 0.02, 0.25, 0.9, 4, 1, -1, 0, 0, 0, 0, 0.1, 0.7);
            zzfx(0.5, 0, 330, 0.05, 0.3, 0.8, 0, 1, 0, 0, 165, 0.25);
            break;
        case 'buy':
            zzfx(0.45, 0, 620, 0, 0.04, 0.12, 1, 1, 0, 0, 310, 0.04);
            break;
        case 'event':
            zzfx(0.45, 0, 880, 0.01, 0.12, 0.45, 0, 1, 0, 0, 440, 0.12);
            break;
        case 'deny':
            zzfx(0.35, 0, 160, 0, 0.05, 0.1, 2, 1, -4);
            break;
    }
}
