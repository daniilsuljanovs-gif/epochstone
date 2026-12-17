import type Phaser from 'phaser';
import { ART_SCALE, COLORS, RADIUS } from './theme';

/**
 * Game art and its fallback.
 *
 * The art lives in `public/game`: one atlas with every sprite (all facing right, angle 0)
 * and two background pictures. It is loaded in the scene preload, so it is only fetched
 * when a run starts. The server tells which files exist (`art` prop of /play, see
 * GameController::artFiles), and only those are requested, so a site without art makes no
 * failed requests. If a file is missing or fails to load, the generated placeholder
 * shapes below are used under the same keys and the game still runs.
 *
 * `hero` and `rival` shapes are drawn light so the skin / rival colour can be applied with
 * a tint; the atlas has a ready sprite per skin and per rival, used without a tint.
 */
export const ART = {
    atlas: 'art-atlas',
    arena: 'art-arena',
    clouds: 'art-clouds',
} as const;

const ART_FILES = {
    atlasImage: '/game/atlas.png',
    atlasData: '/game/atlas.json',
    arena: '/game/arena.webp',
    clouds: '/game/arena-clouds.webp',
} as const;

/** Which art files exist on the server (public/game). Missing ones are never requested. */
export type ArtFiles = {
    atlas: boolean;
    arena: boolean;
    clouds: boolean;
};

export const NO_ART: ArtFiles = { atlas: false, arena: false, clouds: false };

/**
 * Queues the existing art files in the scene loader (skipped when already in the texture
 * cache). Files the server did not report are left out, the shapes stand in for them.
 */
export function preloadArt(
    scene: Phaser.Scene,
    files: ArtFiles = NO_ART,
): void {
    if (files.atlas && !scene.textures.exists(ART.atlas)) {
        scene.load.atlas(ART.atlas, ART_FILES.atlasImage, ART_FILES.atlasData);
    }
    if (files.arena && !scene.textures.exists(ART.arena)) {
        scene.load.image(ART.arena, ART_FILES.arena);
    }
    if (files.clouds && !scene.textures.exists(ART.clouds)) {
        scene.load.image(ART.clouds, ART_FILES.clouds);
    }
}

/**
 * Atlas frames drawn facing up instead of right (round art with one spike or tail).
 * They are turned a quarter clockwise once into their own canvas texture.
 */
const TURN_RIGHT = ['enemy-spitter', 'pellet'];

const turnedKey = (key: string) => `${ART.atlas}-${key}`;

/** Builds the turned copies after the atlas has loaded (once per game). */
export function prepareArt(scene: Phaser.Scene): void {
    if (!scene.textures.exists(ART.atlas)) {
        return;
    }
    const atlas = scene.textures.get(ART.atlas);
    for (const key of TURN_RIGHT) {
        const target = turnedKey(key);
        if (!atlas.has(key) || scene.textures.exists(target)) {
            continue;
        }
        const f = atlas.get(key);
        const canvas = scene.textures.createCanvas(
            target,
            f.cutHeight,
            f.cutWidth,
        );
        if (!canvas) {
            continue;
        }
        const ctx = canvas.getContext();
        ctx.translate(f.cutHeight, 0);
        ctx.rotate(Math.PI / 2);
        ctx.drawImage(
            f.source.image as CanvasImageSource,
            f.cutX,
            f.cutY,
            f.cutWidth,
            f.cutHeight,
            0,
            0,
            f.cutWidth,
            f.cutHeight,
        );
        canvas.refresh();
    }
}

/** True when the atlas is loaded and has a frame with this name. */
export function hasArt(scene: Phaser.Scene, key: string): boolean {
    return (
        scene.textures.exists(ART.atlas) &&
        scene.textures.get(ART.atlas).has(key)
    );
}

/** A texture key + frame to draw `key`: the atlas frame when there is one, else the shape. */
export type Look = {
    texture: string;
    frame: string | undefined;
    scale: number;
};

export function look(scene: Phaser.Scene, key: string): Look {
    if (hasArt(scene, key)) {
        const scale = ART_SCALE[key] ?? 1;
        if (scene.textures.exists(turnedKey(key))) {
            return { texture: turnedKey(key), frame: '__BASE', scale };
        }

        return { texture: ART.atlas, frame: key, scale };
    }

    return { texture: key, frame: undefined, scale: 1 };
}

/** Base drone that skins without their own art are recoloured from. */
const BASE_HERO = 'hero-standard';

function rgb(value: number): [number, number, number] {
    return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

/**
 * Gradient map of the base drone: shadows go to a dark shade of `color`, mid tones to
 * `color`, highlights to `accent`. The same mapping makes the site previews
 * (php artisan game:placeholder-art), so the hangar shows what the arena shows.
 */
export function recolourPixels(
    data: Uint8ClampedArray,
    color: number,
    accent: number,
): void {
    let lo = 255;
    let hi = 0;
    const lum = new Float32Array(data.length / 4);
    for (let i = 0; i < lum.length; i++) {
        const o = i * 4;
        lum[i] = 0.299 * data[o] + 0.587 * data[o + 1] + 0.114 * data[o + 2];
        if (data[o + 3] > 40) {
            lo = Math.min(lo, lum[i]);
            hi = Math.max(hi, lum[i]);
        }
    }
    const range = Math.max(1, hi - lo);
    const c = rgb(color);
    const a = rgb(accent);
    const dark = c.map((v) => v * 0.18);
    for (let i = 0; i < lum.length; i++) {
        const o = i * 4;
        const t = Math.min(1, Math.max(0, (lum[i] - lo) / range));
        for (let k = 0; k < 3; k++) {
            data[o + k] =
                t < 0.5
                    ? dark[k] + (c[k] - dark[k]) * (t / 0.5)
                    : c[k] + (a[k] - c[k]) * ((t - 0.5) / 0.5);
        }
    }
}

/**
 * Look of the player's drone for a skin: its own atlas frame when the art exists, else the
 * base drone recoloured into a canvas texture (made once per skin), else the light shape.
 */
export function skinLook(
    scene: Phaser.Scene,
    skin: string,
    color: number,
    accent: number,
): Look {
    const own = `hero-${skin}`;
    if (hasArt(scene, own)) {
        return look(scene, own);
    }
    if (!hasArt(scene, BASE_HERO)) {
        return { texture: 'hero', frame: undefined, scale: 1 };
    }
    const key = `skin-${skin}-${color.toString(16)}-${accent.toString(16)}`;
    const scale = ART_SCALE[BASE_HERO] ?? 1;
    if (scene.textures.exists(key)) {
        return { texture: key, frame: undefined, scale };
    }
    const f = scene.textures.get(ART.atlas).get(BASE_HERO);
    const canvas = scene.textures.createCanvas(key, f.cutWidth, f.cutHeight);
    if (!canvas) {
        return look(scene, BASE_HERO);
    }
    const ctx = canvas.getContext();
    ctx.drawImage(
        f.source.image as CanvasImageSource,
        f.cutX,
        f.cutY,
        f.cutWidth,
        f.cutHeight,
        0,
        0,
        f.cutWidth,
        f.cutHeight,
    );
    const pixels = ctx.getImageData(0, 0, f.cutWidth, f.cutHeight);
    recolourPixels(pixels.data, color, accent);
    ctx.putImageData(pixels, 0, 0);
    canvas.refresh();

    return { texture: key, frame: undefined, scale };
}

type Painter = (g: Phaser.GameObjects.Graphics, size: number) => void;

type Pt = { x: number; y: number };

function polygon(
    cx: number,
    cy: number,
    r: number,
    sides: number,
    rotation = 0,
): Pt[] {
    const points: Pt[] = [];
    for (let i = 0; i < sides; i++) {
        const a = rotation + (i / sides) * Math.PI * 2;
        points.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r });
    }

    return points;
}

function fillPoly(
    g: Phaser.GameObjects.Graphics,
    points: Pt[],
    close = true,
): void {
    g.fillPoints(points as Phaser.Math.Vector2[], close);
}

function strokePoly(
    g: Phaser.GameObjects.Graphics,
    points: Pt[],
    close = true,
): void {
    g.strokePoints(points as Phaser.Math.Vector2[], close);
}

function glow(
    g: Phaser.GameObjects.Graphics,
    c: number,
    r: number,
    color: number,
    strength = 0.12,
): void {
    for (let i = 5; i >= 1; i--) {
        g.fillStyle(color, strength);
        g.fillCircle(c, c, r * (0.5 + i * 0.1));
    }
}

const painters: Record<string, [number, Painter]> = {
    hero: [
        48,
        (g, s) => {
            const c = s / 2;
            const r = RADIUS.hero;
            g.fillStyle(0xffffff, 1);
            fillPoly(g, polygon(c, c, r, 6), true);
            g.fillStyle(0xffffff, 1);
            g.fillTriangle(c + r - 2, c - 6, c + r + 6, c, c + r - 2, c + 6);
            g.lineStyle(2, COLORS.dark, 0.55);
            strokePoly(g, polygon(c, c, r - 5, 6), true);
            g.fillStyle(COLORS.dark, 0.9);
            g.fillCircle(c + 3, c, 5);
            g.fillStyle(COLORS.crystal, 1);
            g.fillCircle(c + 4, c - 1, 2);
            g.fillStyle(COLORS.dark, 0.7);
            g.fillRect(c - r - 1, c - 9, 5, 6);
            g.fillRect(c - r - 1, c + 3, 5, 6);
        },
    ],
    rival: [
        44,
        (g, s) => {
            const c = s / 2;
            const r = RADIUS.rival;
            g.fillStyle(0xffffff, 1);
            fillPoly(g, polygon(c, c, r, 6, Math.PI / 6), true);
            g.fillTriangle(c + 4, c - r, c + r + 5, c - 7, c + 6, c - 4);
            g.fillTriangle(c + 4, c + r, c + r + 5, c + 7, c + 6, c + 4);
            g.lineStyle(2, COLORS.dark, 0.5);
            g.strokeCircle(c, c, r - 6);
            g.fillStyle(COLORS.dark, 0.85);
            g.fillCircle(c + 2, c, 4);
        },
    ],
    'enemy-mite': [
        28,
        (g, s) => {
            const c = s / 2;
            g.fillStyle(COLORS.rust, 1);
            g.fillTriangle(c + 11, c, c - 8, c - 9, c - 8, c + 9);
            g.lineStyle(2, COLORS.rustDark, 1);
            g.strokeTriangle(c + 11, c, c - 8, c - 9, c - 8, c + 9);
            g.fillStyle(COLORS.eye, 1);
            g.fillCircle(c + 1, c, 3);
        },
    ],
    'enemy-driller': [
        40,
        (g, s) => {
            const c = s / 2;
            g.fillStyle(COLORS.rustDark, 1);
            fillPoly(
                g,
                [
                    { x: c + 18, y: c },
                    { x: c + 2, y: c - 9 },
                    { x: c - 14, y: c - 7 },
                    { x: c - 14, y: c + 7 },
                    { x: c + 2, y: c + 9 },
                ],
                true,
            );
            g.fillStyle(COLORS.rustLight, 1);
            g.fillTriangle(c + 19, c, c + 6, c - 5, c + 6, c + 5);
            g.lineStyle(2, COLORS.rust, 1);
            g.lineBetween(c - 10, c - 4, c - 2, c - 4);
            g.lineBetween(c - 10, c + 4, c - 2, c + 4);
            g.fillStyle(COLORS.eye, 1);
            g.fillCircle(c - 3, c, 2.5);
        },
    ],
    'enemy-spitter': [
        40,
        (g, s) => {
            const c = s / 2;
            g.fillStyle(0x92400e, 1);
            fillPoly(g, polygon(c, c, RADIUS.spitter, 5), true);
            g.lineStyle(2, COLORS.rustLight, 1);
            strokePoly(g, polygon(c, c, RADIUS.spitter, 5), true);
            g.fillStyle(COLORS.slag, 1);
            g.fillCircle(c + 7, c, 5);
            g.fillStyle(COLORS.eye, 1);
            g.fillCircle(c - 4, c, 3);
        },
    ],
    'enemy-bulwark': [
        64,
        (g, s) => {
            const c = s / 2;
            const r = RADIUS.bulwark;
            g.fillStyle(COLORS.rustDark, 1);
            fillPoly(g, polygon(c, c, r, 8, Math.PI / 8), true);
            g.fillStyle(0x78350f, 1);
            fillPoly(g, polygon(c, c, r - 7, 8, Math.PI / 8), true);
            g.lineStyle(3, COLORS.rust, 1);
            strokePoly(g, polygon(c, c, r, 8, Math.PI / 8), true);
            g.fillStyle(COLORS.rust, 1);
            g.fillRect(c + r - 10, c - 12, 9, 24);
            g.fillStyle(COLORS.eye, 1);
            g.fillRect(c + 2, c - 3, 10, 6);
        },
    ],
    'enemy-hive': [
        68,
        (g, s) => {
            const c = s / 2;
            const r = RADIUS.hive;
            glow(g, c, r + 4, COLORS.rust, 0.08);
            g.fillStyle(0x7c2d12, 1);
            g.fillCircle(c, c, r);
            g.fillStyle(COLORS.rust, 1);
            for (const p of polygon(c, c, r * 0.55, 6)) {
                fillPoly(g, polygon(p.x, p.y, 7, 6), true);
            }
            g.fillStyle(COLORS.eye, 1);
            fillPoly(g, polygon(c, c, 8, 6), true);
        },
    ],
    'enemy-overseer': [
        120,
        (g, s) => {
            const c = s / 2;
            const r = RADIUS.overseer;
            glow(g, c, r + 6, COLORS.danger, 0.07);
            const star: Pt[] = [];
            for (let i = 0; i < 16; i++) {
                const a = (i / 16) * Math.PI * 2;
                const rr = i % 2 === 0 ? r : r * 0.72;
                star.push({ x: c + Math.cos(a) * rr, y: c + Math.sin(a) * rr });
            }
            g.fillStyle(0x450a0a, 1);
            fillPoly(g, star, true);
            g.lineStyle(3, COLORS.danger, 1);
            strokePoly(g, star, true);
            g.fillStyle(COLORS.rustDark, 1);
            g.fillCircle(c, c, r * 0.5);
            g.lineStyle(2, COLORS.rustLight, 1);
            g.strokeCircle(c, c, r * 0.5);
            g.fillStyle(COLORS.eye, 1);
            g.fillCircle(c + 6, c, 9);
            g.fillStyle(COLORS.danger, 1);
            g.fillCircle(c + 8, c, 4);
        },
    ],
    bolt: [
        20,
        (g, s) => {
            const c = s / 2;
            g.fillStyle(0xffffff, 0.25);
            g.fillEllipse(c, c, 20, 9);
            g.fillStyle(0xffffff, 1);
            g.fillEllipse(c, c, 14, 5);
        },
    ],
    lance: [
        48,
        (g, s) => {
            const c = s / 2;
            g.fillStyle(0xffffff, 0.25);
            g.fillEllipse(c, c, 48, 12);
            g.fillStyle(0xffffff, 1);
            g.fillEllipse(c, c, 40, 5);
        },
    ],
    seeker: [
        22,
        (g, s) => {
            const c = s / 2;
            g.fillStyle(0xffffff, 1);
            g.fillTriangle(c + 9, c, c - 5, c - 5, c - 5, c + 5);
            g.fillStyle(COLORS.slag, 1);
            g.fillCircle(c - 6, c, 3);
        },
    ],
    pellet: [
        14,
        (g, s) => {
            const c = s / 2;
            g.fillStyle(0xffffff, 0.3);
            g.fillCircle(c, c, 6);
            g.fillStyle(0xffffff, 1);
            g.fillCircle(c, c, 3.5);
        },
    ],
    slag: [
        22,
        (g, s) => {
            const c = s / 2;
            g.fillStyle(COLORS.slag, 0.3);
            g.fillCircle(c, c, 10);
            g.fillStyle(COLORS.slag, 1);
            g.fillCircle(c, c, RADIUS.slag);
            g.fillStyle(COLORS.eye, 1);
            g.fillCircle(c - 2, c - 2, 3);
        },
    ],
    'pickup-repair': [
        30,
        (g, s) => {
            const c = s / 2;
            g.fillStyle(0x22c55e, 0.25);
            g.fillCircle(c, c, 14);
            g.fillStyle(0x14532d, 1);
            g.fillRoundedRect(c - 10, c - 10, 20, 20, 5);
            g.lineStyle(2, 0x86efac, 1);
            g.strokeRoundedRect(c - 10, c - 10, 20, 20, 5);
            g.fillStyle(0xf0fdf4, 1);
            g.fillRect(c - 2, c - 7, 4, 14);
            g.fillRect(c - 7, c - 2, 14, 4);
        },
    ],
    shard: [
        24,
        (g, s) => {
            const c = s / 2;
            g.fillStyle(COLORS.crystal, 0.25);
            g.fillCircle(c, c, 11);
            g.fillStyle(COLORS.crystal, 1);
            fillPoly(
                g,
                [
                    { x: c, y: c - 9 },
                    { x: c + 5, y: c },
                    { x: c, y: c + 9 },
                    { x: c - 5, y: c },
                ],
                true,
            );
            g.fillStyle(0xffffff, 0.9);
            g.fillTriangle(c, c - 7, c + 2, c - 1, c - 2, c - 1);
        },
    ],
    spark: [
        8,
        (g, s) => {
            g.fillStyle(0xffffff, 1);
            g.fillCircle(s / 2, s / 2, s / 2);
        },
    ],
    ring: [
        64,
        (g, s) => {
            g.lineStyle(4, 0xffffff, 1);
            g.strokeCircle(s / 2, s / 2, s / 2 - 3);
        },
    ],
    glow: [
        64,
        (g, s) => {
            glow(g, s / 2, s / 2, 0xffffff, 0.12);
        },
    ],
    shield: [
        56,
        (g, s) => {
            const c = s / 2;
            g.fillStyle(COLORS.shield, 0.15);
            fillPoly(g, polygon(c, c, 26, 6), true);
            g.lineStyle(2, COLORS.shield, 0.9);
            strokePoly(g, polygon(c, c, 26, 6), true);
        },
    ],
    reticle: [
        32,
        (g, s) => {
            const c = s / 2;
            g.lineStyle(2, 0xffffff, 0.9);
            g.strokeCircle(c, c, 9);
            g.lineBetween(c, 1, c, 7);
            g.lineBetween(c, s - 7, c, s - 1);
            g.lineBetween(1, c, 7, c);
            g.lineBetween(s - 7, c, s - 1, c);
        },
    ],
    cloud: [
        256,
        (g, s) => {
            const c = s / 2;
            for (let i = 8; i >= 1; i--) {
                g.fillStyle(COLORS.cloud, 0.06);
                g.fillEllipse(c, c, s * (i / 8), s * (i / 8) * 0.5);
            }
        },
    ],
    crystal: [
        48,
        (g, s) => {
            const c = s / 2;
            g.fillStyle(COLORS.crystalDeep, 1);
            g.fillTriangle(c - 14, s - 4, c - 6, 10, c + 2, s - 4);
            g.fillStyle(COLORS.crystal, 1);
            g.fillTriangle(c - 4, s - 4, c + 4, 2, c + 12, s - 4);
            g.fillStyle(0xffffff, 0.6);
            g.fillTriangle(c + 2, s - 10, c + 4, 8, c + 6, s - 10);
        },
    ],
    island: [
        160,
        (g, s) => {
            const c = s / 2;
            g.fillStyle(COLORS.island, 1);
            fillPoly(
                g,
                [
                    { x: 8, y: c - 10 },
                    { x: s - 8, y: c - 14 },
                    { x: s - 30, y: c + 20 },
                    { x: c + 10, y: s - 10 },
                    { x: c - 20, y: c + 30 },
                    { x: 26, y: c + 14 },
                ],
                true,
            );
            g.fillStyle(0x2e2a55, 1);
            g.fillRect(8, c - 16, s - 16, 7);
            g.fillStyle(COLORS.crystal, 0.7);
            g.fillTriangle(c - 30, c - 16, c - 24, c - 34, c - 18, c - 16);
            g.fillTriangle(c + 20, c - 16, c + 28, c - 40, c + 34, c - 16);
        },
    ],
};

export const TEXTURE_KEYS = Object.keys(painters);

/**
 * Draws every missing placeholder once per game (textures survive scene restarts).
 * Shapes are always available as a fallback, even when the atlas has the same sprite.
 */
export function ensureTextures(scene: Phaser.Scene): void {
    const g = scene.make.graphics({}, false);
    for (const [key, [size, paint]] of Object.entries(painters)) {
        if (scene.textures.exists(key)) {
            continue;
        }
        g.clear();
        paint(g, size);
        g.generateTexture(key, size, size);
    }
    g.destroy();
}
