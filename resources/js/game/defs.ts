import type { BotStyle } from './types';
import { RADIUS } from './theme';

/**
 * Game rules as data: enemies, weapons, rival styles and waves.
 * No Phaser here, so the numbers are easy to read and tune.
 */
export type EnemyKind =
    | 'mite'
    | 'driller'
    | 'spitter'
    | 'bulwark'
    | 'hive'
    | 'overseer';

/**
 * One enemy kind of the swarm. Internal keys (mite, driller, ...) are stable: art files
 * (enemy-<key>), metrics and content use them; only `name` is shown to the player.
 */
export type EnemyDef = {
    /** Name shown to the player (banners, HUD). */
    name: string;
    texture: string;
    radius: number;
    hp: number;
    speed: number;
    damage: number;
    score: number;
    /** Crystals dropped when destroyed (the player's pickups, turned into coins by the server). */
    crystals: number;
    /** 1 = full knockback, 0 = immovable. */
    knockback: number;
    /** Drops one repair kit when the player destroys it (fixed, never random). */
    kit?: boolean;
};

export const ENEMIES: Record<EnemyKind, EnemyDef> = {
    mite: {
        name: 'Runner',
        texture: 'enemy-mite',
        radius: RADIUS.mite,
        hp: 10,
        speed: 140,
        damage: 7,
        score: 10,
        crystals: 1,
        knockback: 1,
    },
    driller: {
        name: 'Charger',
        texture: 'enemy-driller',
        radius: RADIUS.driller,
        hp: 30,
        speed: 75,
        damage: 16,
        score: 25,
        crystals: 2,
        knockback: 0.7,
    },
    spitter: {
        name: 'Spitter',
        texture: 'enemy-spitter',
        radius: RADIUS.spitter,
        hp: 24,
        speed: 90,
        damage: 9,
        score: 30,
        crystals: 2,
        knockback: 0.9,
    },
    bulwark: {
        name: 'Bulwark',
        texture: 'enemy-bulwark',
        radius: RADIUS.bulwark,
        hp: 140,
        speed: 46,
        damage: 20,
        score: 60,
        crystals: 4,
        knockback: 0.12,
        kit: true,
    },
    hive: {
        name: 'Hive',
        texture: 'enemy-hive',
        radius: RADIUS.hive,
        hp: 110,
        speed: 22,
        damage: 12,
        score: 80,
        crystals: 5,
        knockback: 0.2,
        kit: true,
    },
    overseer: {
        name: 'Overseer',
        texture: 'enemy-overseer',
        radius: RADIUS.overseer,
        hp: 1100,
        speed: 48,
        damage: 24,
        score: 500,
        crystals: 20,
        knockback: 0.03,
    },
};

export type WeaponKey = 'blaster' | 'scatter' | 'lance' | 'seekers';

export type WeaponDef = {
    /** Milliseconds between trigger pulls before fire-rate upgrades. */
    interval: number;
    damage: number;
    speed: number;
    /** Lifetime of a bolt in seconds. */
    life: number;
    texture: string;
    /** Multiplied over the art; white keeps the sprite as drawn. */
    tint: number;
    pierce: boolean;
    homing: boolean;
};

export const WEAPONS: Record<WeaponKey, WeaponDef> = {
    blaster: {
        interval: 170,
        damage: 8,
        speed: 760,
        life: 0.75,
        texture: 'bolt',
        tint: 0xffffff,
        pierce: false,
        homing: false,
    },
    scatter: {
        interval: 460,
        damage: 8,
        speed: 620,
        life: 0.42,
        texture: 'pellet',
        tint: 0xffffff,
        pierce: false,
        homing: false,
    },
    lance: {
        interval: 620,
        damage: 30,
        speed: 980,
        life: 0.8,
        texture: 'lance',
        tint: 0xffffff,
        pierce: true,
        homing: false,
    },
    seekers: {
        interval: 330,
        damage: 13,
        speed: 430,
        life: 1.7,
        texture: 'seeker',
        tint: 0xffffff,
        pierce: false,
        homing: true,
    },
};

export function isWeapon(key: string): key is WeaponKey {
    return key in WEAPONS;
}

export type BotStyleDef = {
    hp: number;
    speed: number;
    range: number;
    /** Preferred distance to the target. */
    keep: number;
    interval: number;
    damage: number;
    boltSpeed: number;
    bolts: number;
    spread: number;
    pierce: boolean;
    texture: string;
    tint: number;
};

/** Rival styles (controlled by the game). Damage is lower than the player's so rivals don't take every kill. */
export const BOT_STYLES: Record<BotStyle, BotStyleDef> = {
    aggressive: {
        hp: 110,
        speed: 215,
        range: 280,
        keep: 130,
        interval: 240,
        damage: 6,
        boltSpeed: 700,
        bolts: 1,
        spread: 0,
        pierce: false,
        texture: 'bolt',
        tint: 0xfbcfe8,
    },
    sniper: {
        hp: 90,
        speed: 185,
        range: 540,
        keep: 400,
        interval: 1150,
        damage: 30,
        boltSpeed: 1050,
        bolts: 1,
        spread: 0,
        pierce: true,
        texture: 'lance',
        tint: 0xa7f3d0,
    },
    tank: {
        hp: 240,
        speed: 140,
        range: 230,
        keep: 110,
        interval: 560,
        damage: 6,
        boltSpeed: 600,
        bolts: 3,
        spread: 0.22,
        pierce: false,
        texture: 'pellet',
        tint: 0xe2e8f0,
    },
    collector: {
        hp: 110,
        speed: 235,
        range: 300,
        keep: 200,
        interval: 330,
        damage: 6,
        boltSpeed: 720,
        bolts: 1,
        spread: 0,
        pierce: false,
        texture: 'bolt',
        tint: 0xfde68a,
    },
};

export const RULES = {
    baseHull: 100,
    baseSpeed: 260,
    basePickup: 70,
    collectRadius: 20,
    shardScore: 5,
    waveBonus: 100,
    waveBreak: 3,
    hitInvuln: 0.6,
    reviveInvuln: 2.5,
    regenEvery: 4,
    dashCooldown: 6,
    dashTime: 0.2,
    dashInvuln: 0.35,
    dashSpeed: 3.2,
    botRespawn: 5,
    maxAlive: 55,
    /** Hull restored by one repair kit. */
    repairHeal: 25,
    /** Seconds a repair kit stays in the arena. */
    kitLife: 14,
} as const;

export type WavePlan = {
    queue: EnemyKind[];
    hpMul: number;
    speedMul: number;
    damageMul: number;
    /** Seconds between spawns. */
    spawnGap: number;
    boss: boolean;
};

const WEIGHTS: { kind: EnemyKind; from: number; weight: number }[] = [
    { kind: 'mite', from: 1, weight: 5 },
    { kind: 'driller', from: 2, weight: 2 },
    { kind: 'spitter', from: 3, weight: 2 },
    { kind: 'bulwark', from: 4, weight: 1 },
    { kind: 'hive', from: 6, weight: 0.6 },
];

/** Composition and scaling of wave n (1-based). Every 5th wave brings the boss (overseer). */
export function planWave(
    wave: number,
    random: () => number = Math.random,
): WavePlan {
    const step = wave - 1;
    const boss = wave % 5 === 0;
    const total = boss ? 8 + wave : 9 + Math.floor(wave * 3.4);
    const pool = WEIGHTS.filter((w) => wave >= w.from);
    const sum = pool.reduce((acc, w) => acc + w.weight, 0);
    const queue: EnemyKind[] = boss ? ['overseer'] : [];
    let hives = 0;

    while (queue.length < total) {
        let roll = random() * sum;
        let kind: EnemyKind = 'mite';
        for (const w of pool) {
            roll -= w.weight;
            if (roll <= 0) {
                kind = w.kind;
                break;
            }
        }
        if (kind === 'hive' && (hives >= 2 || boss)) {
            kind = 'mite';
        }
        hives += kind === 'hive' ? 1 : 0;
        queue.push(kind);
    }

    return {
        queue,
        hpMul: 1 + step * 0.14 + step * step * 0.008,
        speedMul: Math.min(1.5, 1 + step * 0.03),
        damageMul: 1 + step * 0.07,
        spawnGap: Math.max(0.22, 0.7 - step * 0.04),
        boss,
    };
}
