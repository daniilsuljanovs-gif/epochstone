/**
 * Picture paths of the game and an <img> that quietly turns into a plain block when a file is
 * missing (part of the art is still colour placeholders).
 */
import { useState } from 'react';
import type { CSSProperties } from 'react';
import { cn } from '@/lib/utils';

export const pad2 = (n: number): string => String(n).padStart(2, '0');

export const art = {
    era: (n: number) => `/game/eras/era-${pad2(n)}.webp`,
    eraSmall: (n: number) => `/game/eras/era-${pad2(n)}-960.webp`,
    tool: (n: number) => `/game/tools/tool-${pad2(n)}.webp`,
    worker: (group: string, i: number) =>
        `/img/workers/worker-${group}-${i}.webp`,
    /** Ages 1-2 share relic-01, 3-4 relic-02 and so on; Deep Strata go round the ten again. */
    relic: (age: number) =>
        `/img/relics/relic-${pad2(((Math.ceil(age / 2) - 1) % 10) + 1)}.webp`,
    rival: (key: string) => `/img/rivals/rival-${key}.webp`,
    skin: (key: string) => `/img/skins/skin-${key}.webp`,
    icon: (key: string) => `/img/icons/icon-${key}.webp`,
    stone: '/game/stone/stone.webp',
    crack1: '/game/stone/stone-crack-1.webp',
    crack2: '/game/stone/stone-crack-2.webp',
    heart: '/game/stone/stone-heart.webp',
};

/**
 * Warm the browser cache with the Hall of Relics (ten relics and the Heart) once the stone is up
 * and the browser is idle, so the tab opens with its pictures already there. Low priority, one
 * at a time, skipped on Save-Data.
 */
export function preloadRelics(): () => void {
    const conn = (
        navigator as Navigator & { connection?: { saveData?: boolean } }
    ).connection;
    if (conn?.saveData) {
        return () => {};
    }
    const files = [
        ...Array.from({ length: 10 }, (_, i) => art.relic(i * 2 + 1)),
        art.heart,
    ];
    let stopped = false;
    let timer = 0;
    const next = (i: number) => {
        if (stopped || i >= files.length) {
            return;
        }
        const img = new Image();
        img.decoding = 'async';
        (img as HTMLImageElement & { fetchPriority?: string }).fetchPriority =
            'low';
        img.onload = img.onerror = () => next(i + 1);
        img.src = files[i];
    };
    const begin = () => next(0);
    if ('requestIdleCallback' in window) {
        timer = window.requestIdleCallback(begin, { timeout: 4000 });
    } else {
        timer = globalThis.setTimeout(begin, 2500) as unknown as number;
    }

    return () => {
        stopped = true;
        if ('cancelIdleCallback' in window) {
            window.cancelIdleCallback(timer);
        }
        clearTimeout(timer);
    };
}

/** Second relic of a pair: same picture, lit with the colour of its age. */
export function relicIsSecond(age: number, special: boolean): boolean {
    return !special && age % 2 === 0;
}

function hue(hex: string): number {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
    if (!m) {
        return 30;
    }
    const v = parseInt(m[1], 16);
    const r = ((v >> 16) & 255) / 255;
    const g = ((v >> 8) & 255) / 255;
    const b = (v & 255) / 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    if (max === min) {
        return 30;
    }
    const d = max - min;
    let h =
        max === r
            ? (g - b) / d + (g < b ? 6 : 0)
            : max === g
              ? (b - r) / d + 2
              : (r - g) / d + 4;
    h *= 60;

    return h;
}

/** CSS filter that tints a shared worker icon towards the light of the age. */
export function tint(light: string): string {
    // sepia() lands near 38 degrees; turn from there to the hue of the age
    return `sepia(0.55) hue-rotate(${Math.round(hue(light) - 38)}deg) saturate(1.25) drop-shadow(0 0 5px ${light}66)`;
}

interface ArtProps {
    src: string;
    alt: string;
    className?: string;
    style?: CSSProperties;
    eager?: boolean;
    test?: string;
}

function ArtImage({ src, alt, className, style, eager, test }: ArtProps) {
    const [failed, setFailed] = useState(false);
    if (failed) {
        return (
            <span
                aria-hidden="true"
                className={cn('block rounded-md bg-edge/50', className)}
                style={style}
            />
        );
    }

    return (
        <img
            src={src}
            alt={alt}
            className={className}
            style={style}
            loading={eager ? 'eager' : 'lazy'}
            decoding="async"
            draggable={false}
            data-test={test}
            onError={() => setFailed(true)}
        />
    );
}

export function Art(props: ArtProps) {
    return <ArtImage key={props.src} {...props} />;
}
