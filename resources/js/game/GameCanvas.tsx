import { usePage } from '@inertiajs/react';
import {
    Award,
    Flag,
    Gem,
    Maximize,
    Medal,
    Minimize,
    Pause,
    Play,
    Shield,
    Sparkles,
    Target,
    Volume2,
    VolumeX,
    Zap,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';
import { ApiError, gameApi } from './api';
import type { RunConfig } from './ArenaScene';
import type { GameHandle } from './createGame';
import { ENEMIES } from './defs';
import { loadoutFromState } from './loadout';
import { onSoundChange, soundEnabled, toggleSound, unlockAudio } from './sfx';
import ShipLevel, { AffordLine } from './ShipLevel';
import { NO_ART } from './textures';
import type { ArtFiles } from './textures';
import type {
    BoardLine,
    Bot,
    HudSnapshot,
    RunEndResult,
    RunProgress,
    RunSummary,
    State,
} from './types';

/**
 * The playable game: lazy-loads Phaser, runs the arena and shows the HUD, pause and
 * end screens in React. `full` mode talks to the server (run, extra lives, result, coins
 * earned); `guest` mode (only while game.guest_demo is on) saves nothing and makes no API
 * calls. `demo` is an old name of `guest`. `art` says which art files exist on the server;
 * without it the game draws its generated shapes and requests no art files.
 */
type Props = {
    mode: 'guest' | 'demo' | 'full';
    state?: State | null;
    bots: Bot[];
    art?: ArtFiles;
    onRunEnd?: (result: RunEndResult) => void;
    onExit?: () => void;
    compact?: boolean;
    autoStart?: boolean;
};

type Phase =
    | 'idle'
    | 'loading'
    | 'running'
    | 'paused'
    | 'reviving'
    | 'finishing'
    | 'ended'
    | 'error';

declare global {
    interface Window {
        /** Test hook (development or ?test=1): end the run, read the phase. */
        __game?: { endRun: () => void; phase: () => string };
    }
}

function clock(seconds: number): string {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;

    return `${m}:${s.toString().padStart(2, '0')}`;
}

type FullscreenDocument = Document & {
    webkitFullscreenEnabled?: boolean;
    webkitFullscreenElement?: Element | null;
    webkitExitFullscreen?: () => Promise<void> | void;
};

type FullscreenElement = HTMLElement & {
    webkitRequestFullscreen?: () => Promise<void> | void;
};

/** Fullscreen API on elements (standard or webkit). False on iPhone, where it is missing. */
function fullscreenSupported(): boolean {
    if (typeof document === 'undefined') {
        return false;
    }
    const doc = document as FullscreenDocument;

    return Boolean(doc.fullscreenEnabled || doc.webkitFullscreenEnabled);
}

function fullscreenElement(): Element | null {
    const doc = document as FullscreenDocument;

    return doc.fullscreenElement ?? doc.webkitFullscreenElement ?? null;
}

async function enterFullscreen(el: HTMLElement): Promise<void> {
    const target = el as FullscreenElement;
    if (target.requestFullscreen) {
        await target.requestFullscreen();
    } else {
        await target.webkitRequestFullscreen?.();
    }
    // Phones: try to turn to landscape (not supported everywhere, so only a try)
    if (window.matchMedia('(pointer: coarse)').matches) {
        try {
            const orientation = screen.orientation as ScreenOrientation & {
                lock?: (o: string) => Promise<void>;
            };
            await orientation.lock?.('landscape');
        } catch {
            // orientation lock is optional
        }
    }
}

async function exitFullscreen(): Promise<void> {
    const doc = document as FullscreenDocument;
    try {
        screen.orientation?.unlock?.();
    } catch {
        // nothing to unlock
    }
    if (doc.exitFullscreen) {
        await doc.exitFullscreen();
    } else {
        await doc.webkitExitFullscreen?.();
    }
}

function errorText(error: unknown): string {
    return error instanceof ApiError
        ? error.message
        : 'Something went wrong. Please try again.';
}

export default function GameCanvas({
    mode,
    state,
    bots,
    art = NO_ART,
    onRunEnd,
    onExit,
    compact = false,
    autoStart = false,
}: Props) {
    const { site } = usePage().props;
    const frameRef = useRef<HTMLDivElement>(null);
    const hostRef = useRef<HTMLDivElement>(null);
    const [sound, setSound] = useState(true);
    const [canFullscreen, setCanFullscreen] = useState(false);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const gameRef = useRef<GameHandle | null>(null);
    const sessionRef = useRef(0);
    const runIdRef = useRef<number | null>(null);
    const livesRef = useRef(0);
    const phaseRef = useRef<Phase>('idle');
    const onRunEndRef = useRef(onRunEnd);
    const startRef = useRef<() => Promise<void>>(async () => {});
    const [phase, setPhaseState] = useState<Phase>('idle');
    const [hud, setHud] = useState<HudSnapshot | null>(null);
    const [result, setResult] = useState<RunEndResult | null>(null);
    const [error, setError] = useState<string | null>(null);

    const setPhase = (next: Phase) => {
        phaseRef.current = next;
        setPhaseState(next);
    };

    useEffect(() => {
        onRunEndRef.current = onRunEnd;
    }, [onRunEnd]);

    const finish = async (summary: RunSummary, session: number) => {
        setPhase('finishing');
        const outcome: RunEndResult = {
            summary,
            saved: null,
            minSeconds: null,
            rank: null,
            bestScore: null,
            leaderboard: null,
            earned: null,
            earnCapped: null,
            progress: null,
            state: null,
            error: null,
        };
        const runId = runIdRef.current;
        runIdRef.current = null;
        if (mode === 'full' && runId !== null) {
            try {
                const response = await gameApi.finishRun(runId, {
                    score: summary.score,
                    wave: summary.wave,
                    kills: summary.kills,
                    crystals: summary.crystals,
                    waves_cleared: summary.wavesCleared,
                    kills_charger: summary.chargers,
                    boss_kills: summary.bossKills,
                    repair_kits: summary.repairKits,
                    clean_waves: summary.cleanWaves,
                    duration: summary.duration,
                    bots: summary.bots,
                });
                outcome.saved = response.saved;
                outcome.minSeconds = response.min_seconds;
                outcome.rank = response.rank;
                outcome.bestScore = response.best_score;
                outcome.leaderboard = response.leaderboard;
                outcome.earned = response.earned;
                outcome.earnCapped = response.earn_capped;
                outcome.progress = response.progress;
                outcome.state = response.state;
            } catch (e) {
                outcome.error = errorText(e);
            }
        }
        if (session !== sessionRef.current) {
            return;
        }
        setResult(outcome);
        setPhase('ended');
        onRunEndRef.current?.(outcome);
    };

    const revive = async (): Promise<{ revived: boolean; lives: number }> => {
        const runId = runIdRef.current;
        if (mode !== 'full' || runId === null || livesRef.current < 1) {
            return { revived: false, lives: livesRef.current };
        }
        setPhase('reviving');
        try {
            const response = await gameApi.useLife(runId);
            livesRef.current = response.extra_lives;
            setPhase('running');

            return { revived: true, lives: response.extra_lives };
        } catch {
            setPhase('running');

            return { revived: false, lives: livesRef.current };
        }
    };

    const start = async () => {
        const session = sessionRef.current;
        setPhase('loading');
        setResult(null);
        setError(null);
        setHud(null);

        let loadout = loadoutFromState(mode === 'full' ? state : null);
        let lives = 0;
        if (mode === 'full') {
            try {
                const response = await gameApi.startRun();
                runIdRef.current = response.run_id;
                loadout = loadoutFromState(response.state);
                lives = response.state.extra_lives;
            } catch (e) {
                if (session === sessionRef.current) {
                    setError(errorText(e));
                    setPhase('error');
                }

                return;
            }
        }
        livesRef.current = lives;

        const config: RunConfig = {
            loadout,
            bots,
            lives,
            art,
            callbacks: {
                onHud: (snapshot) => {
                    if (session === sessionRef.current) {
                        setHud(snapshot);
                    }
                },
                onDown: revive,
                onEnd: (summary) => void finish(summary, session),
            },
        };

        if (gameRef.current) {
            gameRef.current.restart(config);
        } else {
            const { createGame } = await import('./createGame');
            if (session !== sessionRef.current || !hostRef.current) {
                return;
            }
            gameRef.current = createGame(hostRef.current, config);
        }
        setPhase('running');
        hostRef.current?.focus();
    };

    useEffect(() => {
        startRef.current = start;
    });

    // Mount / unmount: Phaser lives only while this component is on the page.
    useEffect(() => {
        sessionRef.current++;
        if (autoStart) {
            void startRef.current();
        }

        return () => {
            sessionRef.current++;
            gameRef.current?.destroy();
            gameRef.current = null;
        };
    }, [autoStart]);

    // Sound on/off (localStorage) and the fullscreen state, kept in sync with Esc / browser exit.
    useEffect(() => {
        setSound(soundEnabled());
        setCanFullscreen(fullscreenSupported());
        const offSound = onSoundChange(setSound);
        const onFullscreen = () =>
            setIsFullscreen(
                frameRef.current !== null &&
                    fullscreenElement() === frameRef.current,
            );
        const onKey = (event: KeyboardEvent) => {
            const target = event.target as HTMLElement | null;
            if (
                (event.key === 'm' || event.key === 'M') &&
                !event.ctrlKey &&
                !event.metaKey &&
                !event.altKey &&
                !target?.closest('input, textarea, select, [contenteditable]')
            ) {
                toggleSound();
            }
        };
        document.addEventListener('fullscreenchange', onFullscreen);
        document.addEventListener('webkitfullscreenchange', onFullscreen);
        window.addEventListener('keydown', onKey);

        return () => {
            offSound();
            document.removeEventListener('fullscreenchange', onFullscreen);
            document.removeEventListener(
                'webkitfullscreenchange',
                onFullscreen,
            );
            window.removeEventListener('keydown', onKey);
        };
    }, []);

    const toggleFullscreen = () => {
        const frame = frameRef.current;
        if (!frame) {
            return;
        }
        const action = fullscreenElement()
            ? exitFullscreen()
            : enterFullscreen(frame);
        action.catch(() => {}).finally(() => hostRef.current?.focus());
    };

    // Pause on Esc and when the tab is hidden.
    useEffect(() => {
        const pause = () => {
            if (phaseRef.current === 'running') {
                gameRef.current?.pause();
                setPhase('paused');
            }
        };
        const resume = () => {
            if (phaseRef.current === 'paused') {
                gameRef.current?.resume();
                setPhase('running');
                hostRef.current?.focus();
            }
        };
        const onKey = (event: KeyboardEvent) => {
            if (event.key !== 'Escape') {
                return;
            }
            if (phaseRef.current === 'running') {
                pause();
            } else {
                resume();
            }
        };
        const onVisibility = () => {
            if (document.hidden) {
                pause();
            }
        };
        window.addEventListener('keydown', onKey);
        document.addEventListener('visibilitychange', onVisibility);

        return () => {
            window.removeEventListener('keydown', onKey);
            document.removeEventListener('visibilitychange', onVisibility);
        };
    }, []);

    // Test hook: only in development or with ?test=1 in the address.
    useEffect(() => {
        if (
            !import.meta.env.DEV &&
            !new URLSearchParams(window.location.search).has('test')
        ) {
            return;
        }
        window.__game = {
            endRun: () => gameRef.current?.endRun(),
            phase: () => phaseRef.current,
        };

        return () => {
            delete window.__game;
        };
    }, []);

    const togglePause = () => {
        if (phase === 'running') {
            gameRef.current?.pause();
            setPhase('paused');
        } else if (phase === 'paused') {
            gameRef.current?.resume();
            setPhase('running');
            hostRef.current?.focus();
        }
    };

    const showHud = hud !== null && phase !== 'idle' && phase !== 'ended';

    return (
        <div
            ref={frameRef}
            className={cn(
                'relative w-full overflow-hidden bg-[#0b1024] text-slate-100 select-none',
                isFullscreen
                    ? 'flex h-full items-center justify-center'
                    : 'rounded-xl border border-slate-700 shadow-lg',
                compact && !isFullscreen ? 'max-w-3xl' : '',
            )}
            data-test="game-canvas"
        >
            <div
                className="relative aspect-[16/10] w-full"
                style={
                    isFullscreen ? { width: 'min(100vw, 160vh)' } : undefined
                }
            >
                <div
                    ref={hostRef}
                    tabIndex={-1}
                    className="absolute inset-0 outline-none [&_canvas]:touch-none"
                    aria-label={`${site.name} game`}
                />

                {showHud && (
                    <Hud
                        hud={hud}
                        compact={compact}
                        showLives={mode === 'full'}
                        canPause={phase === 'running' || phase === 'paused'}
                        onPause={togglePause}
                    />
                )}

                {phase === 'idle' && (
                    <Overlay>
                        <h2
                            className={cn(
                                'font-bold tracking-tight',
                                compact ? 'text-2xl' : 'text-4xl',
                            )}
                        >
                            {site.name}
                        </h2>
                        <p className="mt-2 max-w-md text-sm text-slate-300">
                            Fly your drone, hold the arena against endless waves
                            of enemies and outscore four rivals.
                        </p>
                        <Button
                            size="lg"
                            className="mt-5"
                            onClick={() => void start()}
                            data-test="game-start"
                        >
                            <Play /> Start
                        </Button>
                        <Controls compact={compact} />
                    </Overlay>
                )}

                {phase === 'loading' && <Overlay>Loading the arena…</Overlay>}

                {phase === 'paused' && (
                    <Overlay>
                        <h2 className="text-3xl font-bold">Paused</h2>
                        <Button
                            className="mt-4"
                            onClick={togglePause}
                            data-test="game-resume"
                        >
                            <Play /> Resume
                        </Button>
                        <Controls compact={compact} />
                    </Overlay>
                )}

                {phase === 'reviving' && (
                    <Overlay dim={false}>
                        <p className="rounded-md bg-slate-900/80 px-4 py-2 text-lg font-semibold">
                            Using an extra life…
                        </p>
                    </Overlay>
                )}

                {phase === 'finishing' && <Overlay>Saving the result…</Overlay>}

                {phase === 'error' && (
                    <Overlay>
                        <p className="text-red-300" role="alert">
                            {error}
                        </p>
                        <div className="mt-4 flex gap-2">
                            <Button onClick={() => void start()}>
                                Try again
                            </Button>
                            {onExit && !compact && (
                                <Button variant="outline" onClick={onExit}>
                                    Hangar
                                </Button>
                            )}
                        </div>
                    </Overlay>
                )}

                {phase === 'ended' && result && (
                    <EndScreen
                        result={result}
                        guest={mode !== 'full'}
                        compact={compact}
                        onAgain={() => void start()}
                        onExit={compact ? undefined : onExit}
                    />
                )}

                <div className="absolute right-2 bottom-2 z-10 flex gap-1.5 sm:right-3 sm:bottom-3">
                    <button
                        type="button"
                        onClick={() => {
                            unlockAudio();
                            toggleSound();
                            hostRef.current?.focus();
                        }}
                        aria-pressed={sound}
                        aria-label="Sound"
                        title={sound ? 'Sound on (M)' : 'Sound off (M)'}
                        className="inline-flex items-center gap-1 rounded-md bg-slate-900/70 px-2 py-1.5 text-xs hover:bg-slate-800"
                        data-test="game-sound"
                    >
                        {sound ? (
                            <Volume2 className="size-4" />
                        ) : (
                            <VolumeX className="size-4" />
                        )}
                        <span className={cn(compact && 'sr-only')}>
                            {sound ? 'Sound on' : 'Sound off'}
                        </span>
                    </button>
                    {canFullscreen && (
                        <button
                            type="button"
                            onClick={toggleFullscreen}
                            aria-pressed={isFullscreen}
                            aria-label="Full screen"
                            title={
                                isFullscreen
                                    ? 'Exit full screen'
                                    : 'Full screen'
                            }
                            className="inline-flex items-center gap-1 rounded-md bg-slate-900/70 px-2 py-1.5 text-xs hover:bg-slate-800"
                            data-test="game-fullscreen"
                        >
                            {isFullscreen ? (
                                <Minimize className="size-4" />
                            ) : (
                                <Maximize className="size-4" />
                            )}
                            <span className={cn(compact && 'sr-only')}>
                                {isFullscreen
                                    ? 'Exit full screen'
                                    : 'Full screen'}
                            </span>
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
}

function Overlay({
    children,
    dim = true,
}: {
    children: ReactNode;
    dim?: boolean;
}) {
    return (
        <div
            className={cn(
                'absolute inset-0 flex flex-col items-center justify-center p-4 text-center',
                dim && 'bg-[#0b1024]/80 backdrop-blur-[2px]',
            )}
        >
            {children}
        </div>
    );
}

function Controls({ compact }: { compact: boolean }) {
    return (
        <ul
            className={cn(
                'mt-5 grid gap-x-6 gap-y-1 text-left text-xs text-slate-400',
                compact ? 'grid-cols-1' : 'grid-cols-2',
            )}
        >
            <li>WASD / arrows: move</li>
            <li>Mouse: aim, hold to fire</li>
            <li>F: auto-fire on/off</li>
            <li>Space: dash (perk)</li>
            <li>Esc: pause</li>
            <li>M: sound on/off</li>
            <li>Touch: left side moves, auto-aim</li>
        </ul>
    );
}

function Hud({
    hud,
    compact,
    showLives,
    canPause,
    onPause,
}: {
    hud: HudSnapshot;
    compact: boolean;
    showLives: boolean;
    canPause: boolean;
    onPause: () => void;
}) {
    const hullPct = Math.max(0, Math.min(100, (hud.hull / hud.maxHull) * 100));

    return (
        <div
            className={cn(
                'pointer-events-none absolute inset-0 p-2 font-medium sm:p-3',
                compact ? 'text-[11px]' : 'text-xs sm:text-sm',
            )}
            data-test="game-hud"
        >
            <div className="flex items-start justify-between gap-2">
                <div className="w-32 sm:w-44">
                    <div className="flex justify-between text-slate-300">
                        <span>Hull</span>
                        <span>
                            {hud.hull}/{hud.maxHull}
                        </span>
                    </div>
                    <div className="mt-1 h-2 overflow-hidden rounded bg-slate-800">
                        <div
                            className={cn(
                                'h-full transition-[width] duration-150',
                                hullPct > 35 ? 'bg-teal-400' : 'bg-red-500',
                            )}
                            style={{ width: `${hullPct}%` }}
                        />
                    </div>
                    <div className="mt-1 flex flex-wrap gap-2 text-slate-300">
                        {showLives && <span>Extra lives: {hud.lives}</span>}
                        {hud.shield !== null && (
                            <span
                                className={cn(
                                    'inline-flex items-center gap-1',
                                    hud.shield
                                        ? 'text-sky-300'
                                        : 'text-slate-500',
                                )}
                            >
                                <Shield className="size-3" /> Shield
                            </span>
                        )}
                        {hud.dash !== null && (
                            <span
                                className={cn(
                                    'inline-flex items-center gap-1',
                                    hud.dash >= 1
                                        ? 'text-amber-300'
                                        : 'text-slate-500',
                                )}
                            >
                                <Zap className="size-3" /> Dash
                            </span>
                        )}
                        <span
                            className="inline-flex items-center gap-1 text-cyan-300"
                            data-test="hud-crystals"
                        >
                            <Gem className="size-3" /> {hud.crystals}
                        </span>
                        {hud.autoFire && (
                            <span className="text-amber-300">Auto-fire</span>
                        )}
                    </div>
                </div>

                <div className="text-center">
                    <div className="font-bold tracking-wide">
                        Wave {hud.wave}
                    </div>
                    <div className="text-slate-300 tabular-nums">
                        {clock(hud.time)}
                    </div>
                    {hud.boss !== null && (
                        <div className="mt-1 w-40 sm:w-56">
                            <div className="text-[10px] tracking-widest text-red-300 uppercase">
                                {ENEMIES.overseer.name}
                            </div>
                            <div className="h-2 overflow-hidden rounded bg-slate-800">
                                <div
                                    className="h-full bg-red-500"
                                    style={{ width: `${hud.boss * 100}%` }}
                                />
                            </div>
                        </div>
                    )}
                </div>

                <div className="flex items-start gap-2">
                    <div className="text-right">
                        <div className="text-slate-300">Score</div>
                        <div
                            className={cn(
                                'font-bold tabular-nums',
                                compact ? 'text-base' : 'text-xl',
                            )}
                            data-test="game-score"
                        >
                            {formatNumber(hud.score)}
                        </div>
                    </div>
                    {canPause && (
                        <button
                            type="button"
                            onClick={onPause}
                            className="pointer-events-auto rounded-md bg-slate-900/70 p-1.5 hover:bg-slate-800"
                            aria-label="Pause"
                        >
                            <Pause className="size-4" />
                        </button>
                    )}
                </div>
            </div>

            <RunBoard
                lines={hud.board}
                className={cn(
                    'absolute right-2 sm:right-3',
                    compact ? 'top-14 w-36' : 'top-20 w-44',
                )}
            />
        </div>
    );
}

function RunBoard({
    lines,
    className,
}: {
    lines: BoardLine[];
    className?: string;
}) {
    return (
        <ol
            className={cn(
                'space-y-0.5 rounded-md bg-slate-900/60 p-1.5 text-[11px]',
                className,
            )}
            data-test="run-board"
        >
            {lines.map((line, i) => (
                <li
                    key={line.key}
                    className={cn(
                        'flex items-center gap-1.5',
                        !line.isBot && 'font-bold text-amber-300',
                        line.down && 'opacity-50',
                    )}
                >
                    <span className="w-3 text-slate-500">{i + 1}</span>
                    <span className="truncate">{line.name}</span>
                    <span className="ml-auto tabular-nums">
                        {formatNumber(line.score)}
                    </span>
                </li>
            ))}
        </ol>
    );
}

function EndScreen({
    result,
    guest,
    compact,
    onAgain,
    onExit,
}: {
    result: RunEndResult;
    guest: boolean;
    compact: boolean;
    onAgain: () => void;
    onExit?: () => void;
}) {
    const { site } = usePage().props;
    const coin = site.coin.name;
    const { summary } = result;
    const stats: [string, string][] = [
        ['Score', formatNumber(summary.score)],
        ['Wave', String(summary.wave)],
        ['Kills', formatNumber(summary.kills)],
        ['Time', clock(summary.duration)],
    ];

    let note: string | null = null;
    if (guest) {
        note = 'Guest run: this score is not saved.';
    } else if (result.error) {
        note = result.error;
    } else if (result.saved === false) {
        note = `Runs shorter than ${result.minSeconds} seconds are not ranked.`;
    }

    return (
        <div
            className="absolute inset-0 flex items-center justify-center overflow-y-auto bg-[#0b1024]/85 p-3 backdrop-blur-[2px]"
            data-test="game-end"
        >
            <div
                className={cn(
                    'w-full',
                    compact
                        ? 'max-w-sm'
                        : 'grid max-w-2xl gap-6 sm:grid-cols-2',
                )}
            >
                <div>
                    <h2
                        className={cn(
                            'font-bold',
                            compact ? 'text-xl' : 'text-3xl',
                        )}
                    >
                        Run over
                    </h2>
                    <dl className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-2">
                        {stats.map(([label, value]) => (
                            <div
                                key={label}
                                className="rounded-md bg-slate-800/70 px-2 py-1.5"
                            >
                                <dt className="text-[11px] text-slate-400">
                                    {label}
                                </dt>
                                <dd className="font-semibold tabular-nums">
                                    {value}
                                </dd>
                            </div>
                        ))}
                    </dl>
                    {!guest && result.saved && (
                        <p className="mt-3 text-sm" data-test="game-rank">
                            {result.rank !== null && (
                                <>
                                    Leaderboard rank:{' '}
                                    <strong>#{result.rank}</strong>.{' '}
                                </>
                            )}
                            Best score:{' '}
                            <strong>
                                {formatNumber(result.bestScore ?? 0)}
                            </strong>
                        </p>
                    )}
                    {!guest && result.saved && result.earned !== null && (
                        <div
                            className="mt-3 rounded-md bg-slate-800/70 px-3 py-2 text-sm"
                            data-test="game-earned"
                        >
                            <p>
                                <Gem className="mr-1 inline size-4 align-text-bottom text-cyan-300" />
                                {formatNumber(summary.crystals)} crystals:{' '}
                                <strong className="text-amber-300">
                                    +{formatNumber(result.earned)} {coin}
                                </strong>
                            </p>
                            {result.earnCapped && result.state && (
                                <p
                                    className="mt-1 text-xs text-slate-400"
                                    data-test="game-earn-cap"
                                >
                                    {result.earnCapped === 'run'
                                        ? `Run limit reached: at most ${formatNumber(result.state.earn.per_run_max)} ${coin} per run.`
                                        : `Daily limit reached: at most ${formatNumber(result.state.earn.per_day_max)} ${coin} per day (UTC) from runs.`}
                                </p>
                            )}
                            {result.state && (
                                <AffordLine
                                    state={result.state}
                                    coin={coin}
                                    className="mt-1 text-xs text-slate-300"
                                />
                            )}
                        </div>
                    )}
                    {note && (
                        <p
                            className="mt-3 text-sm text-slate-300"
                            data-test="game-note"
                        >
                            {note}
                        </p>
                    )}
                    {!compact && result.state && (
                        <ShipLevel
                            ship={result.state.ship}
                            dark
                            className="mt-3"
                        />
                    )}
                    <div className="mt-4 flex flex-wrap gap-2">
                        <Button onClick={onAgain} data-test="game-again">
                            Play again
                        </Button>
                        {onExit && (
                            <Button
                                variant="outline"
                                className="text-foreground"
                                onClick={onExit}
                                data-test="game-hangar"
                            >
                                Hangar
                            </Button>
                        )}
                    </div>
                </div>
                {!compact && (
                    <div>
                        <h3 className="mb-2 text-sm font-semibold text-slate-300">
                            This run
                        </h3>
                        <RunBoard lines={summary.board} className="text-sm" />
                        {!guest && result.saved && result.progress && (
                            <ProgressPanel progress={result.progress} />
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}

const noticeIcon = {
    mission: Target,
    rank: Medal,
    title: Award,
    skin: Sparkles,
    trail: Sparkles,
    season: Flag,
} as const;

const periodLabel = { daily: 'Daily', weekly: 'Weekly', career: 'Career' };

/** Missions, achievements and season points this run moved, and the rewards it unlocked. */
function ProgressPanel({ progress }: { progress: RunProgress }) {
    if (!progress.counted) {
        return (
            <p
                className="mt-3 rounded-md bg-slate-800/70 px-3 py-2 text-xs text-slate-300"
                data-test="run-progress"
            >
                This result did not pass the server checks, so it does not count
                toward missions, achievements or the season.
            </p>
        );
    }

    const empty =
        progress.missions.length === 0 &&
        progress.achievements.length === 0 &&
        progress.notices.length === 0 &&
        !progress.season?.gained;

    return (
        <div className="mt-3 space-y-2 text-xs" data-test="run-progress">
            {progress.notices.length > 0 && (
                <ul className="space-y-1" data-test="run-notices">
                    {progress.notices.map((notice, i) => {
                        const Icon = noticeIcon[notice.kind] ?? Sparkles;

                        return (
                            <li
                                key={i}
                                className={cn(
                                    'flex items-start gap-1.5 rounded-md px-2 py-1',
                                    notice.kind === 'skin' ||
                                        notice.kind === 'trail'
                                        ? 'bg-violet-500/20 text-violet-100'
                                        : notice.kind === 'title' ||
                                            notice.kind === 'rank'
                                          ? 'bg-amber-500/15 text-amber-100'
                                          : 'bg-teal-500/15 text-teal-100',
                                )}
                            >
                                <Icon className="mt-0.5 size-3.5 shrink-0" />
                                <span>{notice.text}</span>
                            </li>
                        );
                    })}
                </ul>
            )}
            {progress.missions.length > 0 && (
                <div>
                    <h4 className="mb-1 font-semibold text-slate-300">
                        Missions
                    </h4>
                    <ul className="space-y-1">
                        {progress.missions.map((m) => (
                            <li key={`${m.period}-${m.key}`}>
                                <div className="flex justify-between gap-2">
                                    <span className="truncate">
                                        <span className="text-slate-400">
                                            {periodLabel[m.period]}:
                                        </span>{' '}
                                        {m.title}
                                    </span>
                                    <span className="shrink-0 tabular-nums">
                                        {m.done
                                            ? 'Done'
                                            : `${formatNumber(m.value)}/${formatNumber(m.target)}`}
                                    </span>
                                </div>
                                <Bar value={m.value} max={m.target} />
                            </li>
                        ))}
                    </ul>
                </div>
            )}
            {progress.achievements.length > 0 && (
                <div>
                    <h4 className="mb-1 font-semibold text-slate-300">
                        Achievements
                    </h4>
                    <ul className="space-y-0.5">
                        {progress.achievements.map((a) => (
                            <li
                                key={a.key}
                                className="flex justify-between gap-2"
                            >
                                <span className="truncate">
                                    {a.title}
                                    {a.rank && (
                                        <span className="ml-1 text-amber-300 capitalize">
                                            {a.rank}
                                        </span>
                                    )}
                                </span>
                                <span className="shrink-0 text-slate-300 tabular-nums">
                                    {formatNumber(a.value)}
                                    {a.next_target !== null &&
                                        ` / ${formatNumber(a.next_target)}`}
                                </span>
                            </li>
                        ))}
                    </ul>
                </div>
            )}
            {progress.season && progress.season.gained > 0 && (
                <p className="text-slate-300" data-test="run-season">
                    {progress.season.name}: +{progress.season.gained} season
                    points ({formatNumber(progress.season.points)}
                    {progress.season.next_points !== null &&
                        ` / ${formatNumber(progress.season.next_points)}`}
                    , step {progress.season.step})
                </p>
            )}
            {empty && (
                <p className="text-slate-400">
                    No mission or achievement progress in this run.
                </p>
            )}
        </div>
    );
}

function Bar({ value, max }: { value: number; max: number }) {
    return (
        <div className="mt-0.5 h-1 overflow-hidden rounded bg-slate-800">
            <div
                className="h-full bg-teal-400"
                style={{
                    width: `${Math.min(100, (value / Math.max(1, max)) * 100)}%`,
                }}
            />
        </div>
    );
}
