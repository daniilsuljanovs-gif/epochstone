import Phaser from 'phaser';
import { BOT_STYLES, ENEMIES, planWave, RULES, WEAPONS } from './defs';
import type { BotStyleDef, EnemyDef, EnemyKind, WavePlan } from './defs';
import type { Loadout } from './loadout';
import { sfx } from './sfx';
import type { SoundName } from './sfx';
import {
    ART,
    ensureTextures,
    look,
    prepareArt,
    preloadArt,
    skinLook,
} from './textures';
import type { ArtFiles, Look } from './textures';
import { ARENA, COLORS, FONT, hexColor, RADIUS, VIEW } from './theme';
import type { BoardLine, Bot, HudSnapshot, RunSummary } from './types';

/**
 * Arena scene: the player's drone and four rivals hold a round arena against endless
 * waves of enemies (a boss every 5th wave). Sprites come
 * from the art atlas (generated shapes as a fallback), are moved by hand (no physics
 * engine) and checked with circle collisions.
 */
export type SceneCallbacks = {
    onHud: (snapshot: HudSnapshot) => void;
    /** The hull broke. Resolve with the revive decision (the server spends the life). */
    onDown: () => Promise<{ revived: boolean; lives: number }>;
    onEnd: (summary: RunSummary) => void;
};

export type RunConfig = {
    loadout: Loadout;
    bots: Bot[];
    lives: number;
    /** Art files that exist on the server; missing ones are not requested. */
    art?: ArtFiles;
    callbacks: SceneCallbacks;
};

type Phase = 'break' | 'play' | 'waiting' | 'over';

const PLAYER = 0;
const ENEMY = -1;

class Bolt extends Phaser.GameObjects.Image {
    vx = 0;
    vy = 0;
    life = 0;
    damage = 0;
    owner = PLAYER;
    radius: number = RADIUS.bolt;
    pierce = false;
    homing = false;
    hits = new Set<number>();
}

class Foe extends Phaser.GameObjects.Image {
    uid = 0;
    kind: EnemyKind = 'mite';
    def: EnemyDef = ENEMIES.mite;
    hp = 1;
    maxHp = 1;
    speed = 0;
    damage = 0;
    vx = 0;
    vy = 0;
    kbx = 0;
    kby = 0;
    timer = 0;
    step = 0;
    dirX = 0;
    dirY = 0;
    spawnT = 0;
    flashT = 0;
    /** Display scale of the art at rest (pulses and spawn tweens are relative to it). */
    baseScale = 1;
    lastHit = PLAYER;
    strafe = 1;
    retarget = 0;
    target: Pilot | null = null;
}

class Shard extends Phaser.GameObjects.Image {
    vx = 0;
    vy = 0;
    life = 0;
}

/** Repair kit: dropped by Bulwarks and Hives the player destroys. */
class Kit extends Phaser.GameObjects.Image {
    vx = 0;
    vy = 0;
    life = 0;
}

type BotBrain = {
    def: BotStyleDef;
    skill: number;
    style: Bot['style'];
    respawnT: number;
    thinkT: number;
    wanderX: number;
    wanderY: number;
    wanderT: number;
    target: Foe | null;
    shard: Shard | null;
    strafe: number;
    label: Phaser.GameObjects.Text;
};

type Pilot = {
    index: number;
    key: string;
    name: string;
    sprite: Phaser.GameObjects.Image;
    /** Display scale of the sprite at rest. */
    scale: number;
    radius: number;
    hp: number;
    maxHp: number;
    alive: boolean;
    invuln: number;
    vx: number;
    vy: number;
    aim: number;
    fireT: number;
    score: number;
    kills: number;
    bot: BotBrain | null;
};

function dist2(ax: number, ay: number, bx: number, by: number): number {
    const dx = ax - bx;
    const dy = ay - by;

    return dx * dx + dy * dy;
}

export class ArenaScene extends Phaser.Scene {
    private cfg!: RunConfig;
    private phase: Phase = 'break';
    private alive = false;

    private bolts!: Phaser.GameObjects.Group;
    private slag!: Phaser.GameObjects.Group;
    private foes!: Phaser.GameObjects.Group;
    private shards!: Phaser.GameObjects.Group;
    private kitGroup!: Phaser.GameObjects.Group;

    private pilots: Pilot[] = [];
    private player!: Pilot;
    private trail!: Phaser.GameObjects.Particles.ParticleEmitter;
    private blast!: Phaser.GameObjects.Particles.ParticleEmitter;
    private sparks!: Phaser.GameObjects.Particles.ParticleEmitter;
    /** Muzzle flash in the colour of the skin. */
    private muzzle!: Phaser.GameObjects.Particles.ParticleEmitter;
    private glints!: Phaser.GameObjects.Particles.ParticleEmitter;
    private fx!: Phaser.GameObjects.Graphics;
    private stickFx!: Phaser.GameObjects.Graphics;
    private shieldImg!: Phaser.GameObjects.Image;
    private reticle!: Phaser.GameObjects.Image;
    private bannerTitle!: Phaser.GameObjects.Text;
    private bannerSub!: Phaser.GameObjects.Text;
    private flashRect!: Phaser.GameObjects.Rectangle;
    private bolt!: Phaser.GameObjects.Graphics;
    private cloudLayer: Phaser.GameObjects.Image | null = null;
    private heroLook: Look | null = null;

    private keys!: Record<string, Phaser.Input.Keyboard.Key>;
    private touch = false;
    private autoFire = false;
    private stickId: number | null = null;
    private stickX = 0;
    private stickY = 0;
    private stickDx = 0;
    private stickDy = 0;

    private wave = 0;
    private plan: WavePlan | null = null;
    private queue: EnemyKind[] = [];
    private spawnT = 0;
    private breakT = 0;
    private elapsed = 0;
    private lives = 0;
    private shots = 0;
    /** Crystals the player picked up in this run (the server turns them into coins). */
    private crystals = 0;
    /** Fractional extra crystals from the Salvage Rig, carried to the next kill. */
    private salvageCarry = 0;
    /** Run stats for missions and achievements (the server checks and clips them). */
    private wavesCleared = 0;
    private chargers = 0;
    private bossKills = 0;
    private kits = 0;
    private cleanStreak = 0;
    private bestClean = 0;
    /** The player lost hull during the current wave. */
    private waveHit = false;
    private shieldUp = false;
    private dashCd = 0;
    private dashT = 0;
    private dashX = 0;
    private dashY = 0;
    private regenT = 0;
    private hudT = 0;
    private uid = 0;
    private boss: Foe | null = null;
    /** Last time (ms) each sound played, to keep fast repeats (shots, hits) sparse. */
    private soundAt = new Map<SoundName, number>();

    constructor() {
        super('arena');
    }

    init(data: RunConfig): void {
        this.cfg = data;
        this.phase = 'break';
        this.pilots = [];
        this.wave = 0;
        this.plan = null;
        this.queue = [];
        this.spawnT = 0;
        this.breakT = 2;
        this.elapsed = 0;
        this.lives = data.lives;
        this.shots = 0;
        this.crystals = 0;
        this.salvageCarry = 0;
        this.wavesCleared = 0;
        this.chargers = 0;
        this.bossKills = 0;
        this.kits = 0;
        this.cleanStreak = 0;
        this.bestClean = 0;
        this.waveHit = false;
        this.shieldUp = false;
        this.dashCd = 0;
        this.dashT = 0;
        this.regenT = 0;
        this.hudT = 0;
        this.uid = 0;
        this.boss = null;
        this.soundAt.clear();
        this.stickId = null;
        this.stickDx = 0;
        this.stickDy = 0;
        this.cloudLayer = null;
        this.heroLook = null;
    }

    preload(): void {
        preloadArt(this, this.cfg.art);
    }

    create(): void {
        this.alive = true;
        this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
            this.alive = false;
        });
        this.events.once(Phaser.Scenes.Events.DESTROY, () => {
            this.alive = false;
        });

        ensureTextures(this);
        prepareArt(this);
        this.buildBackdrop();

        this.shards = this.add.group({ classType: Shard, maxSize: 260 });
        this.kitGroup = this.add.group({ classType: Kit, maxSize: 30 });
        this.foes = this.add.group({ classType: Foe, maxSize: 90 });
        this.bolts = this.add.group({ classType: Bolt, maxSize: 420 });
        this.slag = this.add.group({ classType: Bolt, maxSize: 260 });

        this.trail = this.add
            .particles(0, 0, 'spark', {
                lifespan: 320,
                speed: { min: 10, max: 40 },
                scale: { start: 0.9, end: 0 },
                alpha: { start: 0.7, end: 0 },
                tint: this.cfg.loadout.trail,
                frequency: 28,
                blendMode: Phaser.BlendModes.ADD,
            })
            .setDepth(35);
        this.blast = this.add
            .particles(0, 0, 'spark', {
                lifespan: { min: 250, max: 650 },
                speed: { min: 60, max: 280 },
                scale: { start: 1.4, end: 0 },
                alpha: { start: 1, end: 0 },
                color: [
                    COLORS.accentLight,
                    COLORS.accent,
                    COLORS.crystal,
                    COLORS.accentDeep,
                ],
                emitting: false,
                blendMode: Phaser.BlendModes.ADD,
            })
            .setDepth(60);
        this.sparks = this.add
            .particles(0, 0, 'spark', {
                lifespan: 180,
                speed: { min: 40, max: 160 },
                scale: { start: 0.7, end: 0 },
                tint: 0xfff7d6,
                emitting: false,
                blendMode: Phaser.BlendModes.ADD,
            })
            .setDepth(60);
        this.muzzle = this.add
            .particles(0, 0, 'spark', {
                lifespan: 140,
                speed: { min: 30, max: 120 },
                scale: { start: 0.9, end: 0 },
                tint: this.cfg.loadout.flash,
                emitting: false,
                blendMode: Phaser.BlendModes.ADD,
            })
            .setDepth(61);
        this.glints = this.add
            .particles(0, 0, 'spark', {
                lifespan: 400,
                speed: { min: 30, max: 90 },
                scale: { start: 0.8, end: 0 },
                tint: COLORS.crystal,
                emitting: false,
                blendMode: Phaser.BlendModes.ADD,
            })
            .setDepth(60);

        this.fx = this.add.graphics().setDepth(25);
        this.stickFx = this.add.graphics().setDepth(100).setScrollFactor(0);

        this.createPilots();

        this.shieldImg = this.add
            .image(0, 0, 'shield')
            .setDepth(45)
            .setVisible(false)
            .setBlendMode(Phaser.BlendModes.ADD);
        this.reticle = this.add
            .image(0, 0, 'reticle')
            .setDepth(90)
            .setAlpha(0.85);

        this.bannerTitle = this.add
            .text(VIEW.width / 2, VIEW.height * 0.36, '', {
                fontFamily: FONT,
                fontSize: '54px',
                fontStyle: 'bold',
                color: '#f8fafc',
                stroke: '#0b1024',
                strokeThickness: 6,
            })
            .setOrigin(0.5)
            .setScrollFactor(0)
            .setDepth(95)
            .setAlpha(0);
        this.bannerSub = this.add
            .text(VIEW.width / 2, VIEW.height * 0.36 + 46, '', {
                fontFamily: FONT,
                fontSize: '20px',
                color: '#a5f3fc',
                stroke: '#0b1024',
                strokeThickness: 4,
            })
            .setOrigin(0.5)
            .setScrollFactor(0)
            .setDepth(95)
            .setAlpha(0);

        this.setupInput();

        const cam = this.cameras.main;
        cam.setBackgroundColor(COLORS.skyTop);
        cam.setBounds(
            -ARENA.radius - 260,
            -ARENA.radius - 260,
            ARENA.radius * 2 + 520,
            ARENA.radius * 2 + 520,
        );
        cam.startFollow(this.player.sprite, false, 0.1, 0.1);
        cam.centerOn(0, 0);

        this.showBanner('Wave 1', 'Hold the arena');
        this.emitHud();
    }

    // ---------------------------------------------------------------- public

    /** Ends the run right now (also used by the test hook). */
    endRun(): void {
        if (this.phase === 'over') {
            return;
        }
        this.finish(0);
    }

    setLives(lives: number): void {
        this.lives = lives;
    }

    // ---------------------------------------------------------------- setup

    private buildBackdrop(): void {
        const sky = this.add.graphics().setScrollFactor(0).setDepth(0);
        sky.fillGradientStyle(
            COLORS.skyTop,
            COLORS.skyTop,
            COLORS.skyBottom,
            COLORS.skyBottom,
            1,
        );
        sky.fillRect(0, 0, VIEW.width, VIEW.height);

        // Cloud picture under everything, moved a little with the camera (parallax)
        const artClouds = this.textures.exists(ART.clouds);
        if (artClouds) {
            this.cloudLayer = this.add
                .image(VIEW.width / 2, VIEW.height / 2, ART.clouds)
                .setScrollFactor(0)
                .setScale(1.3)
                .setDepth(0.5);
        }

        for (let i = 0; i < 9; i++) {
            const cloud = this.add
                .image(
                    Phaser.Math.Between(-200, VIEW.width + 200),
                    Phaser.Math.Between(-100, VIEW.height + 100),
                    'cloud',
                )
                .setScrollFactor(0.12 + i * 0.03)
                .setScale(Phaser.Math.FloatBetween(2, 4))
                .setAlpha(artClouds ? 0.45 : 0.8)
                .setDepth(1);
            this.tweens.add({
                targets: cloud,
                x: cloud.x + Phaser.Math.Between(140, 320),
                duration: Phaser.Math.Between(16000, 30000),
                yoyo: true,
                repeat: -1,
                ease: 'Sine.easeInOut',
            });
        }

        for (let i = 0; i < 7; i++) {
            const a = (i / 7) * Math.PI * 2 + 0.4;
            const r = ARENA.radius + Phaser.Math.Between(280, 520);
            const island = this.add
                .image(Math.cos(a) * r, Math.sin(a) * r, 'island')
                .setScrollFactor(0.6)
                .setScale(Phaser.Math.FloatBetween(0.6, 1.2))
                .setAlpha(0.75)
                .setDepth(2);
            this.tweens.add({
                targets: island,
                y: island.y + Phaser.Math.Between(10, 24),
                duration: Phaser.Math.Between(2600, 4200),
                yoyo: true,
                repeat: -1,
                ease: 'Sine.easeInOut',
            });
        }

        this.flashRect = this.add
            .rectangle(0, 0, VIEW.width, VIEW.height, COLORS.flash, 1)
            .setOrigin(0)
            .setScrollFactor(0)
            .setDepth(3)
            .setAlpha(0);
        this.bolt = this.add.graphics().setScrollFactor(0).setDepth(3);
        this.time.addEvent({
            delay: 5200,
            loop: true,
            callback: () => this.skyFlash(),
        });

        if (!this.textures.exists('floor') && !this.floorFromArt()) {
            const size = ARENA.radius * 2 + 40;
            const c = size / 2;
            const g = this.make.graphics({}, false);
            g.fillStyle(0x000000, 0.35);
            g.fillCircle(c + 8, c + 14, ARENA.radius + 6);
            g.fillStyle(COLORS.floor, 1);
            g.fillCircle(c, c, ARENA.radius);
            g.fillStyle(COLORS.floorInner, 1);
            g.fillCircle(c, c, ARENA.radius * 0.62);
            g.lineStyle(1.5, COLORS.grid, 0.9);
            const h = ARENA.hex;
            const w = Math.sqrt(3) * h;
            for (let row = -16; row <= 16; row++) {
                for (let col = -16; col <= 16; col++) {
                    const x = c + col * w + (row % 2 === 0 ? 0 : w / 2);
                    const y = c + row * h * 1.5;
                    if (dist2(x, y, c, c) > (ARENA.radius - h) ** 2) {
                        continue;
                    }
                    const pts = [];
                    for (let k = 0; k < 6; k++) {
                        const a = Math.PI / 6 + (k / 6) * Math.PI * 2;
                        pts.push({
                            x: x + Math.cos(a) * h,
                            y: y + Math.sin(a) * h,
                        });
                    }
                    g.strokePoints(pts as Phaser.Math.Vector2[], true);
                }
            }
            g.lineStyle(ARENA.rim, COLORS.rim, 0.25);
            g.strokeCircle(c, c, ARENA.radius - 4);
            g.lineStyle(3, COLORS.rim, 0.9);
            g.strokeCircle(c, c, ARENA.radius - 4);
            g.generateTexture('floor', size, size);
            g.destroy();
        }
        this.add.image(0, 0, 'floor').setDepth(10);

        const rimGlow = this.add
            .graphics()
            .setDepth(11)
            .setBlendMode(Phaser.BlendModes.ADD);
        rimGlow.lineStyle(10, COLORS.rim, 0.35);
        rimGlow.strokeCircle(0, 0, ARENA.radius - 4);
        this.tweens.add({
            targets: rimGlow,
            alpha: 0.25,
            duration: 1400,
            yoyo: true,
            repeat: -1,
            ease: 'Sine.easeInOut',
        });

        for (let i = 0; i < 26; i++) {
            const a =
                (i / 26) * Math.PI * 2 + Phaser.Math.FloatBetween(-0.05, 0.05);
            const r = ARENA.radius + Phaser.Math.Between(4, 26);
            const crystal = this.add
                .image(Math.cos(a) * r, Math.sin(a) * r, 'crystal')
                .setRotation(a + Math.PI / 2)
                .setScale(Phaser.Math.FloatBetween(0.6, 1.3))
                .setDepth(12);
            this.tweens.add({
                targets: crystal,
                alpha: 0.55,
                duration: Phaser.Math.Between(900, 2200),
                yoyo: true,
                repeat: -1,
                delay: Phaser.Math.Between(0, 1500),
            });
        }
    }

    /**
     * Floor texture from the arena picture: tiled, cut to the arena circle, darkened
     * towards the rim so sprites stay readable. False when the picture is not loaded.
     */
    private floorFromArt(): boolean {
        if (!this.textures.exists(ART.arena)) {
            return false;
        }
        const size = ARENA.radius * 2 + 40;
        const c = size / 2;
        const r = ARENA.radius;
        const canvas = this.textures.createCanvas('floor', size, size);
        const ctx = canvas?.getContext();
        const source = this.textures.get(ART.arena).getSourceImage();
        const pattern = ctx?.createPattern(
            source as CanvasImageSource,
            'repeat',
        );
        if (!canvas || !ctx || !pattern) {
            if (canvas) {
                this.textures.remove('floor');
            }

            return false;
        }
        const rgba = (color: number, alpha: number) =>
            `rgba(${(color >> 16) & 255}, ${(color >> 8) & 255}, ${color & 255}, ${alpha})`;

        ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
        ctx.beginPath();
        ctx.arc(c + 8, c + 14, r + 6, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        ctx.beginPath();
        ctx.arc(c, c, r, 0, Math.PI * 2);
        ctx.clip();
        pattern.setTransform(new DOMMatrix().scale(0.4));
        ctx.fillStyle = pattern;
        ctx.fillRect(0, 0, size, size);
        const shade = ctx.createRadialGradient(c, c, r * 0.1, c, c, r);
        shade.addColorStop(0, rgba(COLORS.skyTop, 0.62));
        shade.addColorStop(0.75, rgba(COLORS.skyTop, 0.7));
        shade.addColorStop(1, rgba(COLORS.skyTop, 0.82));
        ctx.fillStyle = shade;
        ctx.fillRect(0, 0, size, size);
        ctx.restore();

        ctx.lineWidth = ARENA.rim;
        ctx.strokeStyle = rgba(COLORS.rim, 0.25);
        ctx.beginPath();
        ctx.arc(c, c, r - 4, 0, Math.PI * 2);
        ctx.stroke();
        ctx.lineWidth = 3;
        ctx.strokeStyle = rgba(COLORS.rim, 0.9);
        ctx.stroke();
        canvas.refresh();

        return true;
    }

    /** Occasional sky flash with a jagged streak (background mood only, no gameplay). */
    private skyFlash(): void {
        if (Math.random() < 0.35) {
            return;
        }
        this.flashRect.setAlpha(0.14);
        this.tweens.add({
            targets: this.flashRect,
            alpha: 0,
            duration: 380,
            ease: 'Quad.easeOut',
        });

        const g = this.bolt;
        g.clear().setAlpha(0.8);
        g.lineStyle(2, COLORS.flash, 1);
        let x = Phaser.Math.Between(80, VIEW.width - 80);
        let y = 0;
        g.beginPath();
        g.moveTo(x, y);
        while (y < VIEW.height * 0.45) {
            x += Phaser.Math.Between(-30, 30);
            y += Phaser.Math.Between(18, 40);
            g.lineTo(x, y);
        }
        g.strokePath();
        this.tweens.add({ targets: g, alpha: 0, duration: 260 });
    }

    private createPilots(): void {
        const loadout = this.cfg.loadout;
        const heroSprite = this.heroImage(0, 60).setDepth(40);
        this.player = {
            index: PLAYER,
            key: 'you',
            name: 'You',
            sprite: heroSprite,
            scale: heroSprite.scaleX,
            radius: RADIUS.hero,
            hp: loadout.maxHull,
            maxHp: loadout.maxHull,
            alive: true,
            invuln: 1,
            vx: 0,
            vy: 0,
            aim: -Math.PI / 2,
            fireT: 0,
            score: 0,
            kills: 0,
            bot: null,
        };
        this.pilots.push(this.player);
        this.trail.startFollow(heroSprite);

        this.cfg.bots.slice(0, 4).forEach((bot, i) => {
            const def = BOT_STYLES[bot.style] ?? BOT_STYLES.aggressive;
            const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
            const color = hexColor(bot.color, 0x94a3b8);
            const x = Math.cos(a) * 220;
            const y = Math.sin(a) * 220;
            // The rival's own sprite from the atlas, else the light shape tinted in its colour
            const art = bot.sprite ? look(this, bot.sprite) : null;
            const sprite =
                art?.frame !== undefined
                    ? this.add.image(x, y, art.texture, art.frame)
                    : this.add.image(x, y, 'rival').setTint(color);
            const scale =
                (art?.frame !== undefined ? art.scale : 1) *
                (bot.style === 'tank' ? 1.25 : 1);
            sprite.setDepth(39).setScale(scale);
            const label = this.add
                .text(sprite.x, sprite.y - 30, bot.name, {
                    fontFamily: FONT,
                    fontSize: '12px',
                    color: bot.color,
                    stroke: '#0b1024',
                    strokeThickness: 3,
                })
                .setOrigin(0.5)
                .setDepth(80);
            const skill = Phaser.Math.Clamp(bot.skill || 1, 0.5, 1.3);
            this.pilots.push({
                index: i + 1,
                key: bot.key,
                name: bot.name,
                sprite,
                scale,
                radius: RADIUS.rival * (bot.style === 'tank' ? 1.25 : 1),
                hp: def.hp,
                maxHp: def.hp,
                alive: true,
                invuln: 1,
                vx: 0,
                vy: 0,
                aim: a,
                fireT: Math.random(),
                score: 0,
                kills: 0,
                bot: {
                    def,
                    skill,
                    style: bot.style,
                    respawnT: 0,
                    thinkT: 0,
                    wanderX: 0,
                    wanderY: 0,
                    wanderT: 0,
                    target: null,
                    shard: null,
                    strafe: Math.random() < 0.5 ? -1 : 1,
                    label,
                },
            });
        });
    }

    /**
     * The player's drone: the skin sprite from the atlas; for a skin without its own art, the
     * base drone recoloured in the skin colours; without any art, the shape tinted in the skin colour.
     */
    private heroImage(x: number, y: number): Phaser.GameObjects.Image {
        const lo = this.cfg.loadout;
        this.heroLook ??= skinLook(this, lo.skin, lo.color, lo.accent);
        const art = this.heroLook;

        return art.texture !== 'hero'
            ? this.add.image(x, y, art.texture, art.frame).setScale(art.scale)
            : this.add.image(x, y, 'hero').setTint(lo.color);
    }

    private setupInput(): void {
        const kb = this.input.keyboard;
        this.keys = kb
            ? (kb.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT,SPACE,F') as Record<
                  string,
                  Phaser.Input.Keyboard.Key
              >)
            : {};
        kb?.on('keydown-F', () => {
            this.autoFire = !this.autoFire;
            this.emitHud();
        });
        kb?.on('keydown-SPACE', () => this.tryDash());

        this.touch =
            !this.sys.game.device.os.desktop &&
            this.sys.game.device.input.touch;
        this.input.addPointer(2);

        this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
            if (p.wasTouch) {
                this.touch = true;
            }
            if (!this.touch) {
                return;
            }
            if (p.x < VIEW.width / 2 && this.stickId === null) {
                this.stickId = p.id;
                this.stickX = p.x;
                this.stickY = p.y;
                this.stickDx = 0;
                this.stickDy = 0;
            } else if (p.x >= VIEW.width / 2) {
                this.tryDash();
            }
        });
        this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
            if (p.id !== this.stickId) {
                return;
            }
            const dx = p.x - this.stickX;
            const dy = p.y - this.stickY;
            const len = Math.hypot(dx, dy);
            const max = 60;
            const k = len > max ? max / len : 1;
            this.stickDx = (dx * k) / max;
            this.stickDy = (dy * k) / max;
        });
        const release = (p: Phaser.Input.Pointer) => {
            if (p.id === this.stickId) {
                this.stickId = null;
                this.stickDx = 0;
                this.stickDy = 0;
            }
        };
        this.input.on('pointerup', release);
        this.input.on('pointerupoutside', release);

        this.events.on(Phaser.Scenes.Events.RESUME, () => {
            this.input.keyboard?.resetKeys();
            this.stickId = null;
            this.stickDx = 0;
            this.stickDy = 0;
        });
    }

    // ---------------------------------------------------------------- loop

    update(_time: number, delta: number): void {
        if (this.phase === 'waiting' || this.phase === 'over') {
            return;
        }
        const dt = Math.min(delta, 50) / 1000;
        this.elapsed += dt;

        if (this.cloudLayer) {
            const cam = this.cameras.main;
            this.cloudLayer.setPosition(
                VIEW.width / 2 - (cam.scrollX + VIEW.width / 2) * 0.05,
                VIEW.height / 2 - (cam.scrollY + VIEW.height / 2) * 0.05,
            );
        }

        if (this.phase === 'break') {
            this.breakT -= dt;
            if (this.breakT <= 0) {
                this.startWave(this.wave + 1);
            }
        } else {
            this.spawnStep(dt);
        }

        this.updatePlayer(dt);
        this.updateBots(dt);
        this.updateFoes(dt);
        this.updateBolts(dt);
        this.updateSlag(dt);
        this.updateShards(dt);
        this.updateKits(dt);
        this.drawFx();

        if (
            this.phase === 'play' &&
            this.queue.length === 0 &&
            this.foes.countActive() === 0
        ) {
            this.waveCleared();
        }

        this.hudT -= dt;
        if (this.hudT <= 0) {
            this.hudT = 0.1;
            this.emitHud();
        }
    }

    // ---------------------------------------------------------------- waves

    /** Plays a sound at most once per `gap` milliseconds (the shot sound: ~12 per second). */
    private playSound(name: SoundName, gap = 0): void {
        const now = performance.now();
        if (gap > 0 && now - (this.soundAt.get(name) ?? -Infinity) < gap) {
            return;
        }
        this.soundAt.set(name, now);
        sfx(name);
    }

    private startWave(n: number): void {
        this.playSound('waveStart');
        this.wave = n;
        this.plan = planWave(n);
        this.queue = [...this.plan.queue];
        this.spawnT = 0.2;
        this.phase = 'play';
        this.waveHit = false;
        if (this.cfg.loadout.shield && this.player.alive) {
            this.raiseShield();
        }
    }

    private waveCleared(): void {
        const bonus = RULES.waveBonus * this.wave;
        this.wavesCleared = this.wave;
        this.cleanStreak = this.waveHit ? 0 : this.cleanStreak + 1;
        this.bestClean = Math.max(this.bestClean, this.cleanStreak);
        if (this.player.alive) {
            this.player.score += bonus;
        }
        for (const p of this.pilots) {
            if (p.bot && p.alive) {
                p.score += Math.round(bonus * 0.5);
            }
        }
        this.phase = 'break';
        this.breakT = RULES.waveBreak;
        const next = this.wave + 1;
        this.showBanner(
            `Wave ${next}`,
            next % 5 === 0
                ? `${ENEMIES.overseer.name} incoming · +${bonus} clear bonus`
                : `+${bonus} clear bonus`,
        );
    }

    private showBanner(title: string, sub: string): void {
        this.bannerTitle.setText(title).setAlpha(0).setScale(0.6);
        this.bannerSub.setText(sub).setAlpha(0);
        this.tweens.add({
            targets: this.bannerTitle,
            alpha: 1,
            scale: 1,
            duration: 360,
            ease: 'Back.easeOut',
            hold: 1500,
            yoyo: true,
        });
        this.tweens.add({
            targets: this.bannerSub,
            alpha: 1,
            duration: 360,
            delay: 120,
            hold: 1380,
            yoyo: true,
        });
    }

    private spawnStep(dt: number): void {
        if (!this.plan || this.queue.length === 0) {
            return;
        }
        this.spawnT -= dt;
        if (this.spawnT > 0 || this.foes.countActive() >= RULES.maxAlive) {
            return;
        }
        this.spawnT = this.plan.spawnGap;
        const kind = this.queue.shift()!;
        let x = 0;
        let y = 0;
        for (let i = 0; i < 8; i++) {
            const a = Math.random() * Math.PI * 2;
            const r = ARENA.radius - 50 - Math.random() * 60;
            x = Math.cos(a) * r;
            y = Math.sin(a) * r;
            if (
                dist2(x, y, this.player.sprite.x, this.player.sprite.y) >
                340 * 340
            ) {
                break;
            }
        }
        this.spawnFoe(kind, x, y, this.plan);
    }

    private spawnFoe(
        kind: EnemyKind,
        x: number,
        y: number,
        plan: WavePlan,
    ): Foe | null {
        const def = ENEMIES[kind];
        const art = look(this, def.texture);
        const foe = this.foes.get(x, y, art.texture, art.frame) as Foe | null;
        if (!foe) {
            return null;
        }
        foe.setTexture(art.texture, art.frame)
            .setActive(true)
            .setVisible(true)
            .setDepth(30)
            .setAlpha(1)
            .setRotation(0);
        foe.clearTint();
        foe.uid = ++this.uid;
        foe.kind = kind;
        foe.def = def;
        foe.maxHp = Math.round(
            def.hp *
                plan.hpMul *
                (kind === 'overseer' ? 1 + (this.wave / 5 - 1) * 0.6 : 1),
        );
        foe.hp = foe.maxHp;
        foe.speed =
            def.speed * plan.speedMul * Phaser.Math.FloatBetween(0.9, 1.1);
        foe.damage = Math.round(def.damage * plan.damageMul);
        foe.vx = 0;
        foe.vy = 0;
        foe.kbx = 0;
        foe.kby = 0;
        foe.timer = Phaser.Math.FloatBetween(0.5, 1.5);
        foe.step = 0;
        foe.spawnT = 0.45;
        foe.flashT = 0;
        foe.lastHit = PLAYER;
        foe.strafe = Math.random() < 0.5 ? -1 : 1;
        foe.retarget = 0;
        foe.target = null;
        foe.baseScale = art.scale;
        foe.setScale(0);
        this.tweens.add({
            targets: foe,
            scale: art.scale,
            duration: 420,
            ease: 'Back.easeOut',
        });

        const ring = this.add
            .image(x, y, 'ring')
            .setTint(kind === 'overseer' ? COLORS.danger : COLORS.accent)
            .setDepth(29)
            .setScale(0.2)
            .setBlendMode(Phaser.BlendModes.ADD);
        this.tweens.add({
            targets: ring,
            scale: (def.radius / 20) * 1.6,
            alpha: 0,
            duration: 520,
            onComplete: () => ring.destroy(),
        });

        if (kind === 'overseer') {
            this.boss = foe;
            this.cameras.main.shake(400, 0.006);
            this.playSound('boss');
        }

        return foe;
    }

    // ---------------------------------------------------------------- player

    private tryDash(): void {
        const p = this.player;
        if (
            !this.cfg.loadout.dash ||
            this.dashCd > 0 ||
            !p.alive ||
            this.phase === 'waiting' ||
            this.phase === 'over'
        ) {
            return;
        }
        let dx = p.vx;
        let dy = p.vy;
        const len = Math.hypot(dx, dy);
        if (len < 20) {
            dx = Math.cos(p.aim);
            dy = Math.sin(p.aim);
        } else {
            dx /= len;
            dy /= len;
        }
        this.dashX = dx;
        this.dashY = dy;
        this.dashT = RULES.dashTime;
        this.dashCd = RULES.dashCooldown;
        p.invuln = Math.max(p.invuln, RULES.dashInvuln);
    }

    private raiseShield(): void {
        this.shieldUp = true;
        this.shieldImg.setVisible(true).setScale(0.3).setAlpha(1);
        this.tweens.add({
            targets: this.shieldImg,
            scale: 1,
            duration: 300,
            ease: 'Back.easeOut',
        });
    }

    private updatePlayer(dt: number): void {
        const p = this.player;
        const s = p.sprite;
        const lo = this.cfg.loadout;
        this.dashCd = Math.max(0, this.dashCd - dt);
        p.invuln = Math.max(0, p.invuln - dt);
        if (!p.alive) {
            return;
        }

        let mx = 0;
        let my = 0;
        const k = this.keys;
        if (k.A?.isDown || k.LEFT?.isDown) mx -= 1;
        if (k.D?.isDown || k.RIGHT?.isDown) mx += 1;
        if (k.W?.isDown || k.UP?.isDown) my -= 1;
        if (k.S?.isDown || k.DOWN?.isDown) my += 1;
        if (mx !== 0 || my !== 0) {
            const len = Math.hypot(mx, my);
            mx /= len;
            my /= len;
        } else if (this.stickId !== null) {
            mx = this.stickDx;
            my = this.stickDy;
        }

        const speed = RULES.baseSpeed * lo.speedMul;
        const blend = 1 - Math.exp(-14 * dt);
        p.vx += (mx * speed - p.vx) * blend;
        p.vy += (my * speed - p.vy) * blend;

        let vx = p.vx;
        let vy = p.vy;
        if (this.dashT > 0) {
            this.dashT -= dt;
            vx = this.dashX * speed * RULES.dashSpeed;
            vy = this.dashY * speed * RULES.dashSpeed;
            if (Math.random() < 0.7) {
                const ghost = this.heroImage(s.x, s.y)
                    .setRotation(s.rotation)
                    .setAlpha(0.5)
                    .setDepth(38);
                this.tweens.add({
                    targets: ghost,
                    alpha: 0,
                    scale: p.scale * 0.7,
                    duration: 260,
                    onComplete: () => ghost.destroy(),
                });
            }
        }
        s.x += vx * dt;
        s.y += vy * dt;
        this.clampToArena(s, p.radius);

        // Aim and fire
        let firing = false;
        if (this.touch) {
            const target = this.nearestFoe(s.x, s.y, 520);
            if (target) {
                p.aim = Math.atan2(target.y - s.y, target.x - s.x);
                firing = true;
            } else if (Math.hypot(p.vx, p.vy) > 30) {
                p.aim = Math.atan2(p.vy, p.vx);
            }
            this.reticle.setVisible(false);
        } else {
            const ptr = this.input.activePointer;
            const world = this.cameras.main.getWorldPoint(ptr.x, ptr.y);
            p.aim = Math.atan2(world.y - s.y, world.x - s.x);
            this.reticle.setPosition(world.x, world.y).setVisible(true);
            firing = this.autoFire || ptr.leftButtonDown();
        }
        s.setRotation(p.aim);

        p.fireT -= dt;
        if (firing && p.fireT <= 0) {
            p.fireT = WEAPONS[lo.weapon].interval / lo.fireRateMul / 1000;
            this.playerFire();
        }

        if (lo.regen > 0 && p.hp < p.maxHp) {
            this.regenT += dt;
            if (this.regenT >= RULES.regenEvery) {
                this.regenT = 0;
                p.hp = Math.min(p.maxHp, p.hp + lo.regen);
            }
        }

        s.setAlpha(
            p.invuln > 0
                ? Math.floor(this.elapsed * 20) % 2 === 0
                    ? 0.45
                    : 1
                : 1,
        );
        if (this.shieldUp) {
            this.shieldImg.setPosition(s.x, s.y).setRotation(this.elapsed);
        }
    }

    private playerFire(): void {
        const p = this.player;
        const s = p.sprite;
        const lo = this.cfg.loadout;
        const w = WEAPONS[lo.weapon];
        this.playSound('shot', 83);
        this.shots++;
        const charged = lo.overcharge && this.shots % 10 === 0;
        const damage = w.damage * lo.damageMul * (charged ? 3 : 1);
        const tint = charged ? COLORS.overcharge : w.tint;
        const scale = charged ? 1.7 : 1;
        const cos = Math.cos(p.aim);
        const sin = Math.sin(p.aim);
        const mx = s.x + cos * 20;
        const my = s.y + sin * 20;

        switch (lo.weapon) {
            case 'scatter':
                for (let i = -2; i <= 2; i++) {
                    this.fireBolt(
                        mx,
                        my,
                        p.aim + i * 0.17,
                        w.speed,
                        damage,
                        w.life,
                        w.texture,
                        tint,
                        PLAYER,
                        false,
                        false,
                        scale,
                    );
                }
                break;
            case 'lance':
                this.fireBolt(
                    mx,
                    my,
                    p.aim,
                    w.speed,
                    damage,
                    w.life,
                    w.texture,
                    tint,
                    PLAYER,
                    true,
                    false,
                    scale,
                );
                break;
            case 'seekers': {
                const side = this.shots % 2 === 0 ? 1 : -1;
                this.fireBolt(
                    s.x - sin * 12 * side,
                    s.y + cos * 12 * side,
                    p.aim + 0.6 * side,
                    w.speed,
                    damage,
                    w.life,
                    w.texture,
                    tint,
                    PLAYER,
                    false,
                    true,
                    scale,
                );
                break;
            }
            default:
                for (const side of [-1, 1]) {
                    this.fireBolt(
                        mx - sin * 7 * side,
                        my + cos * 7 * side,
                        p.aim,
                        w.speed,
                        damage,
                        w.life,
                        w.texture,
                        tint,
                        PLAYER,
                        false,
                        false,
                        scale,
                    );
                }
        }
        this.sparks.explode(charged ? 4 : 1, mx, my);
        this.muzzle.explode(charged ? 5 : 2, mx, my);
    }

    private fireBolt(
        x: number,
        y: number,
        angle: number,
        speed: number,
        damage: number,
        life: number,
        texture: string,
        tint: number,
        owner: number,
        pierce: boolean,
        homing: boolean,
        scale = 1,
    ): void {
        const group = owner === ENEMY ? this.slag : this.bolts;
        const art = look(this, texture);
        const b = group.get(x, y, art.texture, art.frame) as Bolt | null;
        if (!b) {
            return;
        }
        b.setTexture(art.texture, art.frame)
            .setActive(true)
            .setVisible(true)
            .setDepth(owner === ENEMY ? 52 : 50)
            .setRotation(angle)
            .setScale(scale * art.scale)
            .setAlpha(1)
            .setTint(tint)
            .setBlendMode(
                owner === ENEMY
                    ? Phaser.BlendModes.NORMAL
                    : Phaser.BlendModes.ADD,
            );
        b.vx = Math.cos(angle) * speed;
        b.vy = Math.sin(angle) * speed;
        b.life = life;
        b.damage = damage;
        b.owner = owner;
        b.pierce = pierce;
        b.homing = homing;
        b.radius =
            (owner === ENEMY
                ? RADIUS.slag
                : texture === 'lance'
                  ? 9
                  : RADIUS.bolt) * scale;
        b.hits.clear();
    }

    // ---------------------------------------------------------------- bots

    private updateBots(dt: number): void {
        for (const p of this.pilots) {
            const brain = p.bot;
            if (!brain) {
                continue;
            }
            const s = p.sprite;
            p.invuln = Math.max(0, p.invuln - dt);

            if (!p.alive) {
                brain.respawnT -= dt;
                if (brain.respawnT <= 0 && this.phase !== 'over') {
                    this.respawnBot(p);
                }
                continue;
            }

            brain.thinkT -= dt;
            if (brain.thinkT <= 0) {
                brain.thinkT = 0.25 / brain.skill;
                brain.target = this.nearestFoe(s.x, s.y, brain.def.range * 1.8);
                brain.shard = null;
                if (
                    brain.style === 'collector' ||
                    (!brain.target && this.phase === 'break')
                ) {
                    brain.shard = this.nearestShard(
                        s.x,
                        s.y,
                        brain.style === 'collector' ? 420 : 260,
                    );
                }
            }
            if (brain.target && !brain.target.active) {
                brain.target = null;
            }
            if (brain.shard && !brain.shard.active) {
                brain.shard = null;
            }

            let tx: number;
            let ty: number;
            const t = brain.target;
            if (brain.shard && (!t || brain.style === 'collector')) {
                tx = brain.shard.x;
                ty = brain.shard.y;
            } else if (t) {
                const dx = s.x - t.x;
                const dy = s.y - t.y;
                const d = Math.hypot(dx, dy) || 1;
                const keep = brain.def.keep;
                tx = t.x + (dx / d) * keep - (dy / d) * 60 * brain.strafe;
                ty = t.y + (dy / d) * keep + (dx / d) * 60 * brain.strafe;
            } else {
                brain.wanderT -= dt;
                if (brain.wanderT <= 0) {
                    brain.wanderT = Phaser.Math.FloatBetween(2, 4);
                    const a = Math.random() * Math.PI * 2;
                    const r = Math.random() * ARENA.radius * 0.6;
                    brain.wanderX = Math.cos(a) * r;
                    brain.wanderY = Math.sin(a) * r;
                }
                tx = brain.wanderX;
                ty = brain.wanderY;
            }

            // Steering: towards the goal, away from nearby enemies and other drones
            let ax = tx - s.x;
            let ay = ty - s.y;
            const al = Math.hypot(ax, ay);
            if (al > 1) {
                ax /= al;
                ay /= al;
            }
            const scale = Math.min(1, al / 60);
            ax *= scale;
            ay *= scale;
            for (const f of this.foes.getChildren() as Foe[]) {
                if (!f.active) continue;
                const d2 = dist2(s.x, s.y, f.x, f.y);
                const avoid = 70 + f.def.radius;
                if (d2 < avoid * avoid && d2 > 1) {
                    const d = Math.sqrt(d2);
                    ax += ((s.x - f.x) / d) * 1.4;
                    ay += ((s.y - f.y) / d) * 1.4;
                }
            }
            for (const o of this.pilots) {
                if (o === p || !o.alive) continue;
                const d2 = dist2(s.x, s.y, o.sprite.x, o.sprite.y);
                if (d2 < 60 * 60 && d2 > 1) {
                    const d = Math.sqrt(d2);
                    ax += ((s.x - o.sprite.x) / d) * 0.8;
                    ay += ((s.y - o.sprite.y) / d) * 0.8;
                }
            }
            const len = Math.hypot(ax, ay);
            if (len > 1) {
                ax /= len;
                ay /= len;
            }
            const speed = brain.def.speed * (0.85 + brain.skill * 0.15);
            const blend = 1 - Math.exp(-6 * dt);
            p.vx += (ax * speed - p.vx) * blend;
            p.vy += (ay * speed - p.vy) * blend;
            s.x += p.vx * dt;
            s.y += p.vy * dt;
            this.clampToArena(s, p.radius);

            if (t) {
                const want = Math.atan2(t.y - s.y, t.x - s.x);
                p.aim = Phaser.Math.Angle.RotateTo(
                    p.aim,
                    want,
                    8 * brain.skill * dt,
                );
            } else if (Math.hypot(p.vx, p.vy) > 20) {
                p.aim = Phaser.Math.Angle.RotateTo(
                    p.aim,
                    Math.atan2(p.vy, p.vx),
                    6 * dt,
                );
            }
            s.setRotation(p.aim);
            s.setAlpha(p.invuln > 0 ? 0.6 : 1);
            brain.label.setPosition(s.x, s.y - p.radius - 16);

            p.fireT -= dt;
            if (
                t &&
                p.fireT <= 0 &&
                dist2(s.x, s.y, t.x, t.y) < brain.def.range * brain.def.range
            ) {
                p.fireT =
                    ((brain.def.interval / 1000) *
                        Phaser.Math.FloatBetween(0.9, 1.25)) /
                    brain.skill;
                const error =
                    (1.2 - brain.skill) * 0.25 * (Math.random() - 0.5);
                const def = brain.def;
                const mid = (def.bolts - 1) / 2;
                for (let i = 0; i < def.bolts; i++) {
                    this.fireBolt(
                        s.x + Math.cos(p.aim) * 18,
                        s.y + Math.sin(p.aim) * 18,
                        p.aim + error + (i - mid) * def.spread,
                        def.boltSpeed,
                        def.damage,
                        def.range / def.boltSpeed + 0.1,
                        def.texture,
                        def.tint,
                        p.index,
                        def.pierce,
                        false,
                    );
                }
            }

            if (Math.random() < 0.004) {
                brain.strafe *= -1;
            }
        }
    }

    private respawnBot(p: Pilot): void {
        const a = Math.random() * Math.PI * 2;
        const r = ARENA.radius * 0.7;
        p.alive = true;
        p.hp = p.maxHp;
        p.invuln = 2;
        p.vx = 0;
        p.vy = 0;
        p.sprite
            .setPosition(Math.cos(a) * r, Math.sin(a) * r)
            .setVisible(true)
            .setScale(0);
        this.tweens.add({
            targets: p.sprite,
            scale: p.scale,
            duration: 380,
            ease: 'Back.easeOut',
        });
        p.bot?.label.setVisible(true);
    }

    // ---------------------------------------------------------------- enemies

    private pickTarget(f: Foe): Pilot | null {
        let best: Pilot | null = null;
        let bestD = Infinity;
        for (const p of this.pilots) {
            if (!p.alive) continue;
            const d =
                dist2(f.x, f.y, p.sprite.x, p.sprite.y) *
                (p === this.player ? 0.6 : 1);
            if (d < bestD) {
                bestD = d;
                best = p;
            }
        }

        return best;
    }

    private updateFoes(dt: number): void {
        const list = this.foes.getChildren() as Foe[];
        for (const f of list) {
            if (!f.active) continue;

            if (f.flashT > 0) {
                f.flashT -= dt;
                if (f.flashT <= 0) {
                    f.clearTint();
                }
            }
            if (f.spawnT > 0) {
                f.spawnT -= dt;
                continue;
            }

            f.retarget -= dt;
            if (f.retarget <= 0 || !f.target?.alive) {
                f.retarget = 0.6;
                f.target = this.pickTarget(f);
            }
            const t = f.target;
            const tx = t ? t.sprite.x : 0;
            const ty = t ? t.sprite.y : 0;
            const dx = tx - f.x;
            const dy = ty - f.y;
            const d = Math.hypot(dx, dy) || 1;
            const nx = dx / d;
            const ny = dy / d;
            let vx = 0;
            let vy = 0;

            switch (f.kind) {
                case 'mite':
                    vx =
                        nx * f.speed -
                        ny * Math.sin(this.elapsed * 6 + f.uid) * 40;
                    vy =
                        ny * f.speed +
                        nx * Math.sin(this.elapsed * 6 + f.uid) * 40;
                    f.rotation = Math.atan2(vy, vx);
                    break;
                case 'driller':
                    f.timer -= dt;
                    if (f.step === 0) {
                        vx = nx * f.speed;
                        vy = ny * f.speed;
                        f.rotation = Math.atan2(ny, nx);
                        if (d < 340 && f.timer <= 0) {
                            f.step = 1;
                            f.timer = 0.7;
                            f.dirX = nx;
                            f.dirY = ny;
                        }
                    } else if (f.step === 1) {
                        f.rotation +=
                            dt * 4 * Math.sin(this.elapsed * 40) * 0.2;
                        if (f.timer <= 0) {
                            f.step = 2;
                            f.timer = 0.45;
                            f.rotation = Math.atan2(f.dirY, f.dirX);
                        }
                    } else if (f.step === 2) {
                        vx = f.dirX * 600;
                        vy = f.dirY * 600;
                        if (f.timer <= 0) {
                            f.step = 3;
                            f.timer = 0.8;
                        }
                    } else if (f.timer <= 0) {
                        f.step = 0;
                        f.timer = Phaser.Math.FloatBetween(0.6, 1.4);
                    }
                    break;
                case 'spitter': {
                    const want = d > 300 ? 1 : d < 220 ? -1 : 0;
                    vx = nx * f.speed * want - ny * f.speed * 0.6 * f.strafe;
                    vy = ny * f.speed * want + nx * f.speed * 0.6 * f.strafe;
                    f.rotation = Math.atan2(ny, nx);
                    f.timer -= dt;
                    if (f.timer <= 0 && t && d < 520) {
                        f.timer = Phaser.Math.FloatBetween(1.8, 2.6);
                        this.fireBolt(
                            f.x + nx * 16,
                            f.y + ny * 16,
                            Math.atan2(ny, nx),
                            230,
                            f.damage,
                            2.6,
                            'slag',
                            0xffffff,
                            ENEMY,
                            false,
                            false,
                        );
                        this.tweens.add({
                            targets: f,
                            scale: f.baseScale * 1.25,
                            duration: 90,
                            yoyo: true,
                        });
                    }
                    if (Math.random() < 0.006) {
                        f.strafe *= -1;
                    }
                    break;
                }
                case 'bulwark':
                    vx = nx * f.speed;
                    vy = ny * f.speed;
                    f.rotation = Phaser.Math.Angle.RotateTo(
                        f.rotation,
                        Math.atan2(ny, nx),
                        1.5 * dt,
                    );
                    break;
                case 'hive':
                    vx =
                        -f.x * 0.05 +
                        Math.cos(this.elapsed * 0.5 + f.uid) * f.speed;
                    vy =
                        -f.y * 0.05 +
                        Math.sin(this.elapsed * 0.5 + f.uid) * f.speed;
                    f.rotation += dt * 0.6;
                    f.setScale(
                        f.baseScale *
                            (1 + Math.sin(this.elapsed * 4 + f.uid) * 0.05),
                    );
                    f.timer -= dt;
                    if (f.timer <= 0) {
                        f.timer = 4.5;
                        this.hatch(f, 2);
                    }
                    break;
                case 'overseer':
                    vx = nx * f.speed - ny * f.speed * 0.8 * f.strafe;
                    vy = ny * f.speed + nx * f.speed * 0.8 * f.strafe;
                    f.rotation += dt * 0.4;
                    f.timer -= dt;
                    if (f.timer <= 0) {
                        f.timer = 2.4;
                        f.step++;
                        const count = 14 + Math.min(10, this.wave);
                        const offset = f.step * 0.2;
                        for (let i = 0; i < count; i++) {
                            const a = offset + (i / count) * Math.PI * 2;
                            this.fireBolt(
                                f.x + Math.cos(a) * 46,
                                f.y + Math.sin(a) * 46,
                                a,
                                170,
                                Math.round(f.damage * 0.5),
                                3.6,
                                'slag',
                                0xffffff,
                                ENEMY,
                                false,
                                false,
                            );
                        }
                        if (f.step % 3 === 0) {
                            this.hatch(f, 3);
                            f.strafe *= -1;
                        }
                    }
                    break;
            }

            f.kbx *= Math.exp(-6 * dt);
            f.kby *= Math.exp(-6 * dt);
            f.x += (vx + f.kbx) * dt;
            f.y += (vy + f.kby) * dt;
            this.clampToArena(f, f.def.radius);

            // Contact with drones
            for (const p of this.pilots) {
                if (!p.alive) continue;
                const r = p.radius + f.def.radius;
                if (dist2(f.x, f.y, p.sprite.x, p.sprite.y) < r * r) {
                    this.hurtPilot(p, f.damage);
                    const push = 260 * f.def.knockback + 40;
                    f.kbx -= nx * push;
                    f.kby -= ny * push;
                    if (f.kind === 'driller' && f.step === 2) {
                        f.step = 3;
                        f.timer = 0.8;
                    }
                }
            }
        }

        // Keep the swarm from stacking on one spot
        for (let i = 0; i < list.length; i++) {
            const a = list[i];
            if (!a.active) continue;
            for (let j = i + 1; j < list.length; j++) {
                const b = list[j];
                if (!b.active) continue;
                const r = a.def.radius + b.def.radius;
                const dx = b.x - a.x;
                const dy = b.y - a.y;
                const d2 = dx * dx + dy * dy;
                if (d2 < r * r && d2 > 0.01) {
                    const d = Math.sqrt(d2);
                    const overlap = (r - d) / 2;
                    const wa =
                        a.def.knockback /
                        (a.def.knockback + b.def.knockback + 0.001);
                    a.x -= (dx / d) * overlap * wa * 2;
                    a.y -= (dy / d) * overlap * wa * 2;
                    b.x += (dx / d) * overlap * (1 - wa) * 2;
                    b.y += (dy / d) * overlap * (1 - wa) * 2;
                }
            }
        }
    }

    private hatch(parent: Foe, count: number): void {
        if (!this.plan || this.foes.countActive() >= RULES.maxAlive) {
            return;
        }
        for (let i = 0; i < count; i++) {
            const a = Math.random() * Math.PI * 2;
            this.spawnFoe(
                'mite',
                parent.x + Math.cos(a) * 30,
                parent.y + Math.sin(a) * 30,
                this.plan,
            );
        }
    }

    private hurtFoe(
        f: Foe,
        damage: number,
        owner: number,
        kx: number,
        ky: number,
    ): void {
        f.hp -= damage;
        f.lastHit = owner;
        f.kbx += kx * f.def.knockback;
        f.kby += ky * f.def.knockback;
        f.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
        f.flashT = 0.06;
        if (f.hp <= 0) {
            this.killFoe(f);
        } else if (owner === PLAYER) {
            this.playSound('hit', 70);
        }
    }

    private killFoe(f: Foe): void {
        const owner = this.pilots[f.lastHit] ?? this.player;
        if (owner === this.player || f.kind === 'overseer') {
            this.playSound('enemyDown', f.kind === 'overseer' ? 0 : 50);
        }
        const points = Math.round(f.def.score * (1 + (this.wave - 1) * 0.1));
        owner.score += points;
        owner.kills++;
        if (owner === this.player && f.kind === 'driller') {
            this.chargers++;
        }
        if (f.kind === 'overseer') {
            this.bossKills++;
        }
        if (owner === this.player && f.def.kit) {
            this.dropKit(f.x, f.y);
        }

        const big = f.def.radius > 20;
        this.blast.explode(big ? 40 : 14, f.x, f.y);
        if (big) {
            this.cameras.main.shake(
                f.kind === 'overseer' ? 500 : 120,
                f.kind === 'overseer' ? 0.012 : 0.004,
            );
            const ring = this.add
                .image(f.x, f.y, 'ring')
                .setTint(COLORS.accent)
                .setDepth(61)
                .setScale(0.4)
                .setBlendMode(Phaser.BlendModes.ADD);
            this.tweens.add({
                targets: ring,
                scale: f.def.radius / 10,
                alpha: 0,
                duration: 450,
                onComplete: () => ring.destroy(),
            });
        }
        let drops = f.def.crystals;
        if (owner === this.player && this.cfg.loadout.salvageMul > 1) {
            // Salvage Rig: extra crystals from the enemies the player destroys
            this.salvageCarry +=
                f.def.crystals * (this.cfg.loadout.salvageMul - 1);
            const extra = Math.floor(this.salvageCarry);
            this.salvageCarry -= extra;
            drops += extra;
        }
        for (let i = 0; i < drops; i++) {
            this.dropShard(f.x, f.y);
        }
        if (f === this.boss) {
            this.boss = null;
        }
        this.tweens.killTweensOf(f);
        f.clearTint();
        this.foes.killAndHide(f);
    }

    private dropShard(x: number, y: number): void {
        const art = look(this, 'shard');
        const s = this.shards.get(x, y, art.texture, art.frame) as Shard | null;
        if (!s) {
            return;
        }
        const a = Math.random() * Math.PI * 2;
        const v = Phaser.Math.Between(60, 180);
        s.setTexture(art.texture, art.frame)
            .setActive(true)
            .setVisible(true)
            .setDepth(20)
            .setAlpha(1)
            .setScale(art.scale);
        s.vx = Math.cos(a) * v;
        s.vy = Math.sin(a) * v;
        s.life = 12;
    }

    private dropKit(x: number, y: number): void {
        const art = look(this, 'pickup-repair');
        const k = this.kitGroup.get(x, y, art.texture, art.frame) as Kit | null;
        if (!k) {
            return;
        }
        const a = Math.random() * Math.PI * 2;
        k.setTexture(art.texture, art.frame)
            .setActive(true)
            .setVisible(true)
            .setDepth(21)
            .setAlpha(1)
            .setRotation(0)
            .setScale(0);
        this.tweens.add({
            targets: k,
            scale: art.scale,
            duration: 300,
            ease: 'Back.easeOut',
        });
        k.vx = Math.cos(a) * 70;
        k.vy = Math.sin(a) * 70;
        k.life = RULES.kitLife;
    }

    /** Kits drift to the player inside the pickup radius and restore a fixed amount of hull. */
    private updateKits(dt: number): void {
        const p = this.player;
        const pickup = RULES.basePickup * this.cfg.loadout.pickupMul;
        for (const k of this.kitGroup.getChildren() as Kit[]) {
            if (!k.active) continue;
            k.life -= dt;
            if (k.life <= 0) {
                this.kitGroup.killAndHide(k);
                continue;
            }
            k.vx *= Math.exp(-3 * dt);
            k.vy *= Math.exp(-3 * dt);
            k.setAlpha(
                k.life < 3 && Math.floor(k.life * 8) % 2 === 0 ? 0.3 : 1,
            );
            if (p.alive) {
                const d2 = dist2(k.x, k.y, p.sprite.x, p.sprite.y);
                if (d2 < RULES.collectRadius ** 2 + p.radius * p.radius) {
                    this.kits++;
                    this.playSound('pickup');
                    p.hp = Math.min(p.maxHp, p.hp + RULES.repairHeal);
                    this.glints.explode(10, k.x, k.y);
                    this.floatText(k.x, k.y, `+${RULES.repairHeal} hull`);
                    this.kitGroup.killAndHide(k);
                    continue;
                }
                if (d2 < pickup * pickup) {
                    const d = Math.sqrt(d2) || 1;
                    k.vx += ((p.sprite.x - k.x) / d) * 1200 * dt;
                    k.vy += ((p.sprite.y - k.y) / d) * 1200 * dt;
                }
            }
            k.x += k.vx * dt;
            k.y += k.vy * dt;
        }
    }

    private floatText(x: number, y: number, text: string): void {
        const label = this.add
            .text(x, y - 16, text, {
                fontFamily: FONT,
                fontSize: '14px',
                fontStyle: 'bold',
                color: '#86efac',
                stroke: '#0b1024',
                strokeThickness: 3,
            })
            .setOrigin(0.5)
            .setDepth(85);
        this.tweens.add({
            targets: label,
            y: y - 48,
            alpha: 0,
            duration: 900,
            onComplete: () => label.destroy(),
        });
    }

    // ---------------------------------------------------------------- projectiles

    private updateBolts(dt: number): void {
        const foes = this.foes.getChildren() as Foe[];
        for (const b of this.bolts.getChildren() as Bolt[]) {
            if (!b.active) continue;
            b.life -= dt;
            if (
                b.life <= 0 ||
                dist2(b.x, b.y, 0, 0) > (ARENA.radius + 200) ** 2
            ) {
                this.bolts.killAndHide(b);
                continue;
            }
            if (b.homing) {
                const target = this.nearestFoe(b.x, b.y, 420);
                if (target) {
                    const want = Math.atan2(target.y - b.y, target.x - b.x);
                    const cur = Math.atan2(b.vy, b.vx);
                    const next = Phaser.Math.Angle.RotateTo(cur, want, 6 * dt);
                    const sp = Math.hypot(b.vx, b.vy);
                    b.vx = Math.cos(next) * sp;
                    b.vy = Math.sin(next) * sp;
                    b.rotation = next;
                }
            }
            b.x += b.vx * dt;
            b.y += b.vy * dt;

            for (const f of foes) {
                if (!f.active || f.spawnT > 0) continue;
                const r = b.radius + f.def.radius;
                if (dist2(b.x, b.y, f.x, f.y) >= r * r) continue;
                if (b.pierce) {
                    if (b.hits.has(f.uid)) continue;
                    b.hits.add(f.uid);
                }
                const sp = Math.hypot(b.vx, b.vy) || 1;
                this.sparks.explode(3, b.x, b.y);
                this.hurtFoe(
                    f,
                    b.damage,
                    b.owner,
                    (b.vx / sp) * 120,
                    (b.vy / sp) * 120,
                );
                if (!b.pierce) {
                    this.bolts.killAndHide(b);
                    break;
                }
            }
        }
    }

    private updateSlag(dt: number): void {
        for (const b of this.slag.getChildren() as Bolt[]) {
            if (!b.active) continue;
            b.life -= dt;
            b.x += b.vx * dt;
            b.y += b.vy * dt;
            b.rotation += dt * 5;
            if (
                b.life <= 0 ||
                dist2(b.x, b.y, 0, 0) > (ARENA.radius + 120) ** 2
            ) {
                this.slag.killAndHide(b);
                continue;
            }
            for (const p of this.pilots) {
                if (!p.alive) continue;
                const r = b.radius + p.radius;
                if (dist2(b.x, b.y, p.sprite.x, p.sprite.y) < r * r) {
                    this.hurtPilot(p, b.damage);
                    this.blast.explode(5, b.x, b.y);
                    this.slag.killAndHide(b);
                    break;
                }
            }
        }
    }

    private updateShards(dt: number): void {
        const player = this.player;
        const pickup = RULES.basePickup * this.cfg.loadout.pickupMul;
        for (const s of this.shards.getChildren() as Shard[]) {
            if (!s.active) continue;
            s.life -= dt;
            if (s.life <= 0) {
                this.shards.killAndHide(s);
                continue;
            }
            s.vx *= Math.exp(-3 * dt);
            s.vy *= Math.exp(-3 * dt);
            s.rotation += dt * 2;
            s.setAlpha(
                s.life < 3 && Math.floor(s.life * 8) % 2 === 0 ? 0.3 : 1,
            );

            for (const p of this.pilots) {
                if (!p.alive) continue;
                const magnet =
                    p === player
                        ? pickup
                        : p.bot?.style === 'collector'
                          ? 110
                          : 36;
                const d2 = dist2(s.x, s.y, p.sprite.x, p.sprite.y);
                if (d2 < RULES.collectRadius ** 2 + p.radius * p.radius) {
                    p.score += RULES.shardScore;
                    if (p === player) {
                        this.crystals++;
                        this.playSound('pickup', 60);
                    }
                    this.glints.explode(5, s.x, s.y);
                    this.shards.killAndHide(s);
                    break;
                }
                if (d2 < magnet * magnet) {
                    const d = Math.sqrt(d2) || 1;
                    s.vx += ((p.sprite.x - s.x) / d) * 1400 * dt;
                    s.vy += ((p.sprite.y - s.y) / d) * 1400 * dt;
                }
            }
            s.x += s.vx * dt;
            s.y += s.vy * dt;
        }
    }

    // ---------------------------------------------------------------- damage

    private hurtPilot(p: Pilot, damage: number): void {
        if (
            !p.alive ||
            p.invuln > 0 ||
            this.phase === 'over' ||
            this.phase === 'waiting'
        ) {
            return;
        }
        if (p === this.player && this.shieldUp) {
            this.shieldUp = false;
            p.invuln = 0.6;
            this.tweens.add({
                targets: this.shieldImg,
                scale: 1.8,
                alpha: 0,
                duration: 260,
                onComplete: () => this.shieldImg.setVisible(false),
            });
            this.glints.explode(14, p.sprite.x, p.sprite.y);
            this.playSound('playerHit');

            return;
        }

        p.hp -= damage;
        p.invuln = p === this.player ? RULES.hitInvuln : 0.25;
        if (p === this.player) {
            this.waveHit = true;
            this.playSound('playerHit');
        }
        this.sparks.explode(8, p.sprite.x, p.sprite.y);
        if (p === this.player) {
            this.cameras.main.shake(140, 0.006);
            this.cameras.main.flash(90, 120, 20, 20, false);
        }
        if (p.hp > 0) {
            return;
        }

        p.hp = 0;
        p.alive = false;
        this.blast.explode(36, p.sprite.x, p.sprite.y);
        p.sprite.setVisible(false);
        if (p.bot) {
            p.bot.respawnT = RULES.botRespawn;
            p.bot.label.setVisible(false);

            return;
        }

        this.trail.stop();
        this.shieldImg.setVisible(false);
        this.shieldUp = false;
        void this.playerDown();
    }

    private async playerDown(): Promise<void> {
        this.phase = 'waiting';
        this.emitHud();
        let revived = false;
        if (this.lives > 0) {
            try {
                const result = await this.cfg.callbacks.onDown();
                revived = result.revived;
                this.lives = result.lives;
            } catch {
                revived = false;
            }
        }
        if (!this.alive || this.phase !== 'waiting') {
            return;
        }
        if (revived) {
            this.revive();
        } else {
            this.finish(900);
        }
    }

    private revive(): void {
        const p = this.player;
        this.playSound('extraLife');
        p.alive = true;
        p.hp = p.maxHp;
        p.invuln = RULES.reviveInvuln;
        p.sprite.setVisible(true).setScale(0);
        this.tweens.add({
            targets: p.sprite,
            scale: p.scale,
            duration: 400,
            ease: 'Back.easeOut',
        });
        this.trail.start();
        this.phase =
            this.queue.length > 0 || this.foes.countActive() > 0
                ? 'play'
                : 'break';

        const ring = this.add
            .image(p.sprite.x, p.sprite.y, 'ring')
            .setTint(COLORS.rim)
            .setDepth(61)
            .setBlendMode(Phaser.BlendModes.ADD);
        this.tweens.add({
            targets: ring,
            scale: 9,
            alpha: 0,
            duration: 600,
            onComplete: () => ring.destroy(),
        });
        for (const f of this.foes.getChildren() as Foe[]) {
            if (!f.active) continue;
            const d = Math.hypot(f.x - p.sprite.x, f.y - p.sprite.y) || 1;
            if (d < 260) {
                f.kbx += ((f.x - p.sprite.x) / d) * 700 * f.def.knockback + 1;
                f.kby += ((f.y - p.sprite.y) / d) * 700 * f.def.knockback + 1;
            }
        }
        for (const b of this.slag.getChildren() as Bolt[]) {
            if (b.active) this.slag.killAndHide(b);
        }
        this.emitHud();
    }

    private finish(delay: number): void {
        this.phase = 'over';
        this.playSound('gameOver');
        this.emitHud();
        const summary: RunSummary = {
            score: this.player.score,
            wave: this.wave,
            kills: this.player.kills,
            crystals: this.crystals,
            wavesCleared: this.wavesCleared,
            chargers: this.chargers,
            bossKills: this.bossKills,
            repairKits: this.kits,
            cleanWaves: this.bestClean,
            duration: Math.floor(this.elapsed),
            bots: this.pilots
                .filter((p) => p.bot)
                .map((p) => ({ key: p.key, score: p.score })),
            board: this.board(),
        };
        const done = () => {
            if (this.alive) {
                this.cfg.callbacks.onEnd(summary);
            }
        };
        if (delay > 0) {
            this.time.delayedCall(delay, done);
        } else {
            done();
        }
    }

    // ---------------------------------------------------------------- helpers

    private clampToArena(o: { x: number; y: number }, radius: number): void {
        const max = ARENA.radius - radius - 6;
        const d2 = o.x * o.x + o.y * o.y;
        if (d2 > max * max) {
            const d = Math.sqrt(d2);
            o.x = (o.x / d) * max;
            o.y = (o.y / d) * max;
        }
    }

    private nearestFoe(x: number, y: number, range: number): Foe | null {
        let best: Foe | null = null;
        let bestD = range * range;
        for (const f of this.foes.getChildren() as Foe[]) {
            if (!f.active || f.spawnT > 0) continue;
            const d = dist2(x, y, f.x, f.y);
            if (d < bestD) {
                bestD = d;
                best = f;
            }
        }

        return best;
    }

    private nearestShard(x: number, y: number, range: number): Shard | null {
        let best: Shard | null = null;
        let bestD = range * range;
        for (const s of this.shards.getChildren() as Shard[]) {
            if (!s.active) continue;
            const d = dist2(x, y, s.x, s.y);
            if (d < bestD) {
                bestD = d;
                best = s;
            }
        }

        return best;
    }

    private drawFx(): void {
        const g = this.fx;
        g.clear();
        const pulse = 0.35 + Math.abs(Math.sin(this.elapsed * 18)) * 0.5;
        for (const f of this.foes.getChildren() as Foe[]) {
            if (!f.active) continue;
            if (f.kind === 'driller' && f.step === 1) {
                g.lineStyle(f.def.radius * 1.4, COLORS.danger, pulse * 0.35);
                g.lineBetween(f.x, f.y, f.x + f.dirX * 290, f.y + f.dirY * 290);
                g.lineStyle(2, COLORS.danger, pulse);
                g.lineBetween(f.x, f.y, f.x + f.dirX * 290, f.y + f.dirY * 290);
            }
            if (f.def.radius > 20 && f.hp < f.maxHp && f.kind !== 'overseer') {
                const w = f.def.radius * 1.6;
                g.fillStyle(COLORS.dark, 0.8);
                g.fillRect(f.x - w / 2, f.y - f.def.radius - 12, w, 4);
                g.fillStyle(COLORS.accent, 1);
                g.fillRect(
                    f.x - w / 2,
                    f.y - f.def.radius - 12,
                    (w * Math.max(0, f.hp)) / f.maxHp,
                    4,
                );
            }
        }

        const sg = this.stickFx;
        sg.clear();
        if (this.stickId !== null) {
            sg.lineStyle(2, 0xffffff, 0.35);
            sg.strokeCircle(this.stickX, this.stickY, 60);
            sg.fillStyle(0xffffff, 0.35);
            sg.fillCircle(
                this.stickX + this.stickDx * 60,
                this.stickY + this.stickDy * 60,
                22,
            );
        }
    }

    private board(): BoardLine[] {
        return this.pilots
            .map((p) => ({
                key: p.key,
                name: p.name,
                score: p.score,
                isBot: p.bot !== null,
                down: !p.alive,
            }))
            .sort((a, b) => b.score - a.score);
    }

    private emitHud(): void {
        const p = this.player;
        const lo = this.cfg.loadout;
        this.cfg.callbacks.onHud({
            hull: Math.max(0, Math.ceil(p.hp)),
            maxHull: p.maxHp,
            score: p.score,
            wave: Math.max(1, this.wave),
            time: Math.floor(this.elapsed),
            kills: p.kills,
            crystals: this.crystals,
            lives: this.lives,
            shield: lo.shield ? this.shieldUp : null,
            dash: lo.dash ? 1 - this.dashCd / RULES.dashCooldown : null,
            autoFire: this.autoFire,
            touch: this.touch,
            boss: this.boss?.active
                ? Math.max(0, this.boss.hp / this.boss.maxHp)
                : null,
            board: this.board(),
        });
    }
}
