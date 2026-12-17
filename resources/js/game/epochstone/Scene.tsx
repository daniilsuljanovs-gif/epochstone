/**
 * The stone: era background, the stone picture by crack stage, targets on it (Fault Line,
 * Geode Pocket, Echo Spark, Heart Seam knots), the Crust bar, event banners and a canvas with
 * chips and damage numbers. Strikes start on pointerdown; holding strikes 8 times a second.
 */
// The engine changes outside React; the screen redraws on a timer, so no automatic memoisation here.
'use no memo';

import { useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent, ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { Art, art } from './art';
import { stoneStage } from './controller';
import type { EpochController } from './controller';
import { ECON, ageSeed, formatNumber, hash01, onceTime } from './economy';
import type { StrikeResult, StrikeTarget } from './engine';
import { StoneFx } from './particles';
import { strikeSound } from './sound';
import { unlockAudio } from './zzfx';

export interface Skin {
    key: string;
    /** picture shown by the cursor on desktop, null for the plain mark */
    image: string | null;
    color: string;
    accent: string;
}

const NODES = [
    [50, 24],
    [45, 37],
    [54, 50],
    [46, 63],
    [52, 76],
];

const HOLD_DELAY = 280;

function spot(seed: number, age: number, i: number, salt: number) {
    const s = ageSeed(seed, age);

    return {
        x: 30 + 40 * hash01(s, salt + i * 3),
        y: 24 + 46 * hash01(s, salt + i * 3 + 1),
        r: -35 + 70 * hash01(s, salt + i * 3 + 2),
    };
}

function Banner({
    tone,
    children,
    test,
}: {
    tone: string;
    children: ReactNode;
    test: string;
}) {
    return (
        <div
            data-test={test}
            className="pointer-events-none rounded-md border px-3 py-1 text-center text-xs font-semibold tracking-wide text-ink shadow-lg backdrop-blur-sm sm:text-sm"
            style={{
                borderColor: tone,
                background: `color-mix(in srgb, ${tone} 28%, rgba(18,15,13,0.78))`,
            }}
        >
            {children}
        </div>
    );
}

export default function Scene({
    c,
    skin,
    mobile,
    overlay,
}: {
    c: EpochController;
    skin: Skin;
    mobile: boolean;
    overlay?: ReactNode;
}) {
    const e = c.engine;
    const info = e.info;
    const sceneRef = useRef<HTMLDivElement>(null);
    const stoneRef = useRef<HTMLDivElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const cursorRef = useRef<HTMLImageElement>(null);
    const fxRef = useRef<StoneFx | null>(null);
    const skinRef = useRef(skin);
    const hold = useRef<{
        timer: number;
        interval: number;
        target: StrikeTarget;
        x: number;
        y: number;
    } | null>(null);
    const [bgFailed, setBgFailed] = useState<string | null>(null);
    skinRef.current = skin;

    // canvas size, frame hook and chips for strikes the scene did not start
    useEffect(() => {
        const fx = new StoneFx();
        fxRef.current = fx;
        const canvas = canvasRef.current;
        const scene = sceneRef.current;
        fx.attach(canvas);
        let ro: ResizeObserver | null = null;
        if (canvas && scene) {
            const fit = () =>
                fx.resize(canvas, scene.clientWidth, scene.clientHeight);
            fit();
            ro = new ResizeObserver(fit);
            ro.observe(scene);
        }
        c.onFrame = (dt) => fx.frame(dt);
        let lastAuto = 0;
        c.onAutoHit = (hit) => {
            const now = performance.now();
            if (now - lastAuto < 140) {
                return;
            }
            lastAuto = now;
            const p = stonePoint();
            if (p) {
                show(hit, p.x, p.y, false);
            }
        };

        return () => {
            ro?.disconnect();
            c.onFrame = null;
            c.onAutoHit = null;
            stopHold();
        };
    }, [c]);

    function stonePoint(): { x: number; y: number } | null {
        const scene = sceneRef.current?.getBoundingClientRect();
        const stone = stoneRef.current?.getBoundingClientRect();
        if (!scene || !stone) {
            return null;
        }

        return {
            x:
                stone.left -
                scene.left +
                stone.width * (0.3 + Math.random() * 0.4),
            y:
                stone.top -
                scene.top +
                stone.height * (0.25 + Math.random() * 0.5),
        };
    }

    function show(hit: StrikeResult, x: number, y: number, sound = true) {
        const fx = fxRef.current;
        const sk = skinRef.current;
        if (fx) {
            const strong =
                hit.crit || hit.geodeOpened || hit.nodeCleared || hit.spark;
            fx.burst(x, y, strong ? 12 : 5, sk.color, sk.accent);
            fx.label(
                x,
                y - 12,
                '+' + formatNumber(hit.damage),
                sk.color,
                strong,
            );
            if (hit.spark) {
                fx.label(x, y - 44, '+1 Echo', sk.accent, true);
            } else if (hit.nodeCleared) {
                fx.label(x, y - 44, 'Knot cleared', sk.accent, true);
            } else if (hit.geodeOpened) {
                fx.label(x, y - 44, 'Geode opened', sk.accent, true);
            }
        }
        if (sound) {
            strikeSound(c.engine.info.material, hit.crit || hit.geodeOpened);
        }
        stoneRef.current?.animate(
            [
                { transform: 'translate(0, 0) rotate(0deg)' },
                {
                    transform: `translate(${hit.crit ? -5 : -2}px, 1px) rotate(-0.5deg)`,
                },
                {
                    transform: `translate(${hit.crit ? 4 : 2}px, -1px) rotate(0.4deg)`,
                },
                { transform: 'translate(0, 0) rotate(0deg)' },
            ],
            { duration: hit.crit ? 220 : 130, easing: 'ease-out' },
        );
    }

    function strikeAt(target: StrikeTarget, x: number, y: number) {
        const hit = c.strike(target);
        if (hit) {
            show(hit, x, y);
        }
    }

    function stopHold() {
        const h = hold.current;
        if (h) {
            window.clearTimeout(h.timer);
            window.clearInterval(h.interval);
            hold.current = null;
        }
        window.removeEventListener('pointerup', stopHold);
        window.removeEventListener('pointercancel', stopHold);
    }

    function onDown(ev: ReactPointerEvent, target: StrikeTarget) {
        ev.stopPropagation();
        if (ev.pointerType === 'mouse' && ev.button !== 0) {
            return;
        }
        ev.preventDefault();
        unlockAudio();
        const box = sceneRef.current?.getBoundingClientRect();
        const x = ev.clientX - (box?.left ?? 0);
        const y = ev.clientY - (box?.top ?? 0);
        strikeAt(target, x, y);
        stopHold();
        const h = { timer: 0, interval: 0, target, x, y };
        h.timer = window.setTimeout(() => {
            h.interval = window.setInterval(() => {
                // a target that closed under the finger falls back to the stone
                const t =
                    h.target === 'fault' && c.engine.openFault() < 0
                        ? 'stone'
                        : h.target === 'geode' && c.engine.openGeode() < 0
                          ? 'stone'
                          : h.target;
                strikeAt(
                    t,
                    h.x + (Math.random() - 0.5) * 16,
                    h.y + (Math.random() - 0.5) * 16,
                );
            }, 1000 / ECON.click.hold_per_second);
        }, HOLD_DELAY);
        hold.current = h;
        window.addEventListener('pointerup', stopHold);
        window.addEventListener('pointercancel', stopHold);
    }

    function onMove(ev: ReactPointerEvent) {
        const box = sceneRef.current?.getBoundingClientRect();
        if (!box) {
            return;
        }
        const x = ev.clientX - box.left;
        const y = ev.clientY - box.top;
        if (hold.current) {
            hold.current.x = x;
            hold.current.y = y;
        }
        if (cursorRef.current && ev.pointerType === 'mouse') {
            cursorRef.current.style.transform = `translate(${x + 10}px, ${y - 46}px)`;
            cursorRef.current.style.opacity = '1';
        }
    }

    // ------------------------------------------------------------------ what is on the stone now
    const progress = e.progress();
    const stage = stoneStage(progress);
    const heart = e.heartSeamAge();
    const stoneSrc = heart
        ? art.heart
        : stage === 2
          ? art.crack2
          : stage === 1
            ? art.crack1
            : art.stone;
    const crustLeft = Math.max(0, e.crust() - e.s.damage_age);
    const fault = e.openFault();
    const geode = e.openGeode();
    const spark = e.openSpark();
    const active = e.active();
    const seed = e.s.seed;
    const age = e.s.age;
    const quakeAt = onceTime('quake_night', seed, age);
    const veinAt = onceTime('hardened_vein', seed, age);
    const scale = c.timescale || 1;
    const left = (start: number | null, duration: number) =>
        start === null
            ? 0
            : Math.ceil(Math.max(0, start + duration - e.s.age_time) / scale);
    const bg = art.era(info.art);
    const nodesLeft = ECON.heart_seam.nodes - e.s.heart_nodes;

    return (
        <div
            ref={sceneRef}
            data-test="scene"
            className="relative isolate h-full w-full touch-manipulation overflow-hidden bg-deep select-none"
            onPointerMove={onMove}
            onPointerLeave={() => {
                if (cursorRef.current) {
                    cursorRef.current.style.opacity = '0';
                }
            }}
            style={{ WebkitTapHighlightColor: 'transparent' }}
        >
            {bgFailed !== bg && (
                <picture>
                    <source
                        media="(max-width: 960px)"
                        srcSet={art.eraSmall(info.art)}
                    />
                    <img
                        src={bg}
                        alt=""
                        aria-hidden="true"
                        className="absolute inset-0 -z-10 h-full w-full object-cover"
                        draggable={false}
                        onError={() => setBgFailed(bg)}
                    />
                </picture>
            )}
            <div
                aria-hidden="true"
                className="absolute inset-0 -z-10"
                style={{
                    background: `radial-gradient(ellipse 55% 60% at 50% 48%, ${info.light}38, transparent 70%), linear-gradient(to bottom, rgba(18,15,13,0.55), rgba(18,15,13,0.05) 30%, rgba(18,15,13,0.1) 70%, rgba(18,15,13,0.8))`,
                }}
            />

            {/* Crust bar */}
            <div className="absolute inset-x-3 top-3 z-20 sm:inset-x-6 sm:top-4">
                <div className="flex items-baseline justify-between gap-3 text-ink">
                    <p
                        className="font-display text-sm tracking-wide sm:text-lg"
                        data-test="age-name"
                    >
                        <span className="text-dim">{info.short} · </span>
                        {info.name}
                    </p>
                    <p
                        className="text-xs tabular-nums sm:text-sm"
                        data-test="crust-left"
                    >
                        Crust{' '}
                        <span className="font-semibold">
                            {formatNumber(crustLeft)}
                        </span>
                    </p>
                </div>
                <div
                    className="mt-1 h-2.5 overflow-hidden rounded-full border border-edge bg-deep/80"
                    role="progressbar"
                    aria-label="Crust broken"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.round(progress * 100)}
                >
                    <div
                        className="h-full rounded-full transition-[width] duration-200"
                        style={{
                            width: `${progress * 100}%`,
                            background: `linear-gradient(90deg, ${info.light}, #f2b544)`,
                        }}
                    />
                </div>
                <div className="mt-2 flex flex-col items-center gap-1.5">
                    {active.quake && (
                        <Banner tone="#c4492f" test="banner-quake">
                            Quake Night · all damage ×
                            {ECON.events.quake_night.mult} ·{' '}
                            {left(quakeAt, ECON.events.quake_night.duration)} s
                        </Banner>
                    )}
                    {active.vein && (
                        <Banner tone="#8fa3b8" test="banner-vein">
                            Hardened Vein · workers ×
                            {ECON.events.hardened_vein.dps_mult}, strikes ×
                            {ECON.events.hardened_vein.click_mult} ·{' '}
                            {left(veinAt, ECON.events.hardened_vein.duration)} s
                        </Banner>
                    )}
                    {heart && (
                        <Banner tone="#f2b544" test="banner-heart">
                            Heart Seam · {e.s.heart_nodes} of{' '}
                            {ECON.heart_seam.nodes} knots cleared
                            {nodesLeft > 0
                                ? ` · ${e.s.node_hits} / ${ECON.heart_seam.hits_per_node}`
                                : ''}
                        </Banner>
                    )}
                </div>
            </div>

            {/* The stone */}
            <div
                className={cn(
                    'absolute inset-x-0 z-10 flex justify-center',
                    mobile
                        ? 'top-[18%] bottom-[16%]'
                        : 'top-[14%] bottom-[12%]',
                )}
            >
                <div
                    ref={stoneRef}
                    data-test="stone"
                    role="button"
                    tabIndex={0}
                    aria-label={`Strike the stone with the ${info.tool}`}
                    className="relative h-full cursor-crosshair touch-manipulation outline-none"
                    style={{ aspectRatio: '845 / 1100' }}
                    onPointerDown={(ev) => onDown(ev, 'stone')}
                    onKeyDown={(ev) => {
                        if (ev.key === ' ' || ev.key === 'Enter') {
                            ev.preventDefault();
                            unlockAudio();
                            const p = stonePoint();
                            strikeAt('stone', p?.x ?? 0, p?.y ?? 0);
                        }
                    }}
                    onContextMenu={(ev) => ev.preventDefault()}
                >
                    <Art
                        src={stoneSrc}
                        alt=""
                        eager
                        className="pointer-events-none h-full w-full object-contain drop-shadow-[0_18px_30px_rgba(0,0,0,0.6)]"
                    />

                    {heart &&
                        NODES.map(([x, y], i) => {
                            const cleared = i < e.s.heart_nodes;
                            const current = i === e.s.heart_nodes;

                            return (
                                <button
                                    key={i}
                                    type="button"
                                    data-test={`node-${i}`}
                                    aria-label={
                                        cleared
                                            ? 'Knot cleared'
                                            : 'Strike the knot'
                                    }
                                    disabled={cleared}
                                    className={cn(
                                        'absolute size-9 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 sm:size-11',
                                        cleared
                                            ? 'border-dim/40 bg-deep/60'
                                            : 'border-brand bg-brand/30 shadow-[0_0_18px_#f2b544]',
                                        current && 'epoch-pulse',
                                    )}
                                    style={{ left: `${x}%`, top: `${y}%` }}
                                    onPointerDown={(ev) =>
                                        !cleared && onDown(ev, 'node')
                                    }
                                >
                                    {current && (
                                        <svg
                                            viewBox="0 0 36 36"
                                            className="absolute inset-0 -rotate-90"
                                        >
                                            <circle
                                                cx="18"
                                                cy="18"
                                                r="15"
                                                fill="none"
                                                stroke="#fff3cf"
                                                strokeWidth="3"
                                                strokeDasharray={`${(e.s.node_hits / ECON.heart_seam.hits_per_node) * 94.2} 94.2`}
                                            />
                                        </svg>
                                    )}
                                </button>
                            );
                        })}

                    {fault >= 0 &&
                        (() => {
                            const p = spot(seed, age, fault, 1100);

                            return (
                                <button
                                    type="button"
                                    data-test="fault-line"
                                    aria-label="Strike the Fault Line"
                                    className="epoch-fault absolute h-[12%] w-[44%] -translate-x-1/2 -translate-y-1/2"
                                    style={{
                                        left: `${p.x}%`,
                                        top: `${p.y}%`,
                                        rotate: `${p.r}deg`,
                                    }}
                                    onPointerDown={(ev) => onDown(ev, 'fault')}
                                >
                                    <svg
                                        viewBox="0 0 100 24"
                                        preserveAspectRatio="none"
                                        className="h-full w-full overflow-visible"
                                    >
                                        <polyline
                                            points="0,12 14,8 24,15 37,7 50,14 63,9 74,16 86,8 100,12"
                                            fill="none"
                                            stroke="#f2b544"
                                            strokeWidth="5"
                                            strokeLinejoin="round"
                                            style={{
                                                filter: 'drop-shadow(0 0 6px #f2b544) drop-shadow(0 0 14px #e0703a)',
                                            }}
                                        />
                                        <polyline
                                            points="0,12 14,8 24,15 37,7 50,14 63,9 74,16 86,8 100,12"
                                            fill="none"
                                            stroke="#fff3cf"
                                            strokeWidth="1.6"
                                            strokeLinejoin="round"
                                        />
                                    </svg>
                                </button>
                            );
                        })()}

                    {geode >= 0 &&
                        (() => {
                            const p = spot(seed, age, geode, 2200);

                            return (
                                <button
                                    type="button"
                                    data-test="geode"
                                    aria-label="Strike the Geode Pocket"
                                    className="epoch-pulse absolute grid size-14 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 border-[#b9a6ff] text-xs font-bold text-ink sm:size-16"
                                    style={{
                                        left: `${p.x}%`,
                                        top: `${p.y}%`,
                                        background:
                                            'radial-gradient(circle, #b9a6ffcc, #5a3d9a99 60%, transparent 75%)',
                                    }}
                                    onPointerDown={(ev) => onDown(ev, 'geode')}
                                >
                                    {e.geodeHitsOf(geode)} /{' '}
                                    {ECON.events.geode.hits}
                                </button>
                            );
                        })()}

                    {spark >= 0 &&
                        (() => {
                            const p = spot(seed, age, spark, 3300);

                            return (
                                <button
                                    type="button"
                                    data-test="echo-spark"
                                    aria-label="Catch the Echo Spark"
                                    className="epoch-pulse absolute size-10 -translate-x-1/2 -translate-y-1/2 rounded-full"
                                    style={{
                                        left: `${p.x}%`,
                                        top: `${p.y}%`,
                                        background:
                                            'radial-gradient(circle, #fff3cf, #f2b544 35%, transparent 70%)',
                                        boxShadow: '0 0 24px #f2b544',
                                    }}
                                    onPointerDown={(ev) => onDown(ev, 'spark')}
                                />
                            );
                        })()}
                </div>
            </div>

            <canvas
                ref={canvasRef}
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 z-20 h-full w-full"
            />

            {!mobile && skin.image && (
                <img
                    ref={cursorRef}
                    src={skin.image}
                    alt=""
                    aria-hidden="true"
                    className="pointer-events-none absolute top-0 left-0 z-30 size-10 opacity-0 transition-opacity"
                    style={{ filter: `drop-shadow(0 0 6px ${skin.color})` }}
                    onError={(ev) => {
                        (ev.currentTarget as HTMLImageElement).style.display =
                            'none';
                    }}
                />
            )}

            {overlay}
        </div>
    );
}
