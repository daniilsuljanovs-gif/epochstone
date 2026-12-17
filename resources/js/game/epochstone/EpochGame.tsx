/**
 * Epochstone on /play: header (Guild Rank, Flint, sound, full screen), the stone with its panels,
 * Workshop, Hall of Relics and Board. Desktop: three columns; phone (< 768 px): the stone on top
 * at 55% of the screen and tabs below. The engine lives in a controller; React redraws ~10 times
 * a second, chips and numbers are drawn on a canvas every animation frame.
 */
// The engine changes outside React; the screen redraws on a timer, so no automatic memoisation here.
'use no memo';

import { router } from '@inertiajs/react';
import { Gem, Maximize2, Minimize2, Volume2, VolumeX } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import { preloadRelics } from './art';
import { EpochController } from './controller';
import { BreakDialog, OfflineDialog } from './dialogs';
import { damageForRank, formatNumber } from './economy';
import {
    Abilities,
    BreakButton,
    EventFeed,
    Rivals,
    Stats,
    Tool,
    Workers,
    btn,
} from './panels';
import type { Bulk } from './panels';
import Scene from './Scene';
import type { Skin } from './Scene';
import { setSound, soundOn } from './sound';
import { Board, RelicsHall, Workshop } from './tabs';
import type { BoardRow, GameState } from './types';
import { useIsMobile } from '@/hooks/use-mobile';
import { unlockAudio } from './zzfx';

type DeskTab = 'stone' | 'workshop' | 'relics' | 'board';
type PhoneTab =
    | 'workers'
    | 'tools'
    | 'abilities'
    | 'workshop'
    | 'relics'
    | 'board';

const DESK_TABS: { key: DeskTab; label: string }[] = [
    { key: 'stone', label: 'Stone' },
    { key: 'workshop', label: 'Workshop' },
    { key: 'relics', label: 'Hall of Relics' },
    { key: 'board', label: 'Board' },
];

const PHONE_TABS: { key: PhoneTab; label: string }[] = [
    { key: 'workers', label: 'Workers' },
    { key: 'tools', label: 'Tools' },
    { key: 'abilities', label: 'Abilities' },
    { key: 'workshop', label: 'Workshop' },
    { key: 'relics', label: 'Relics' },
    { key: 'board', label: 'Board' },
];

const STYLE = `
@keyframes epoch-pulse { 0%, 100% { scale: 1; opacity: 0.9 } 50% { scale: 1.12; opacity: 1 } }
@keyframes epoch-flicker { 0%, 100% { opacity: 1 } 50% { opacity: 0.72 } }
@keyframes epoch-glow { 0%, 100% { box-shadow: 0 0 0 0 rgba(242,181,68,0.55) } 50% { box-shadow: 0 0 22px 4px rgba(242,181,68,0.45) } }
@keyframes epoch-rise { from { transform: translateY(24px) rotate(-6deg); opacity: 0 } to { transform: none; opacity: 1 } }
@keyframes epoch-toast { from { transform: translateY(-8px); opacity: 0 } to { transform: none; opacity: 1 } }
.epoch-pulse { animation: epoch-pulse 1.1s ease-in-out infinite }
.epoch-fault { animation: epoch-flicker 0.8s ease-in-out infinite }
.epoch-glow:not(:disabled) { animation: epoch-glow 1.8s ease-in-out infinite }
.epoch-rise { animation: epoch-rise 0.8s ease-out both }
.epoch-toast { animation: epoch-toast 0.25s ease-out both }
@media (prefers-reduced-motion: reduce) { .epoch-pulse, .epoch-fault, .epoch-glow, .epoch-rise, .epoch-toast { animation: none } }
`;

function readParams(): { scale: number | null; bot: boolean } {
    if (typeof window === 'undefined') {
        return { scale: null, bot: false };
    }
    const q = new URLSearchParams(window.location.search);
    const raw = Number(q.get('timescale'));

    return {
        scale: Number.isFinite(raw) && raw > 0 ? raw : null,
        bot: q.get('bot') === '1',
    };
}

function RankBar({ c, compact }: { c: EpochController; compact: boolean }) {
    const r = c.server.rank;
    const life = Math.max(r.lifetime_damage, c.engine.s.lifetime_damage);
    let share = 1;
    if (r.next_rank_at !== null) {
        const from = Math.log10(Math.max(1, damageForRank(r.rank)));
        const to = Math.log10(Math.max(1, r.next_rank_at));
        share =
            to > from
                ? Math.min(
                      1,
                      Math.max(
                          0,
                          (Math.log10(Math.max(1, life)) - from) / (to - from),
                      ),
                  )
                : 0;
    }
    const next = r.milestones.find((m) => !m.claimed && m.rank > r.rank);

    return (
        <div className="min-w-0 flex-1" data-test="guild-rank">
            <div className="flex items-baseline gap-2 text-sm">
                <span className="font-display font-semibold text-ink">
                    Guild Rank {r.rank}
                </span>
                {!compact && next && (
                    <span className="truncate text-xs text-dim">
                        Rank {next.rank}: {next.reward}
                    </span>
                )}
            </div>
            <div
                className="relative mt-1 h-1.5 max-w-80 overflow-hidden rounded-full bg-deep"
                role="progressbar"
                aria-label="Progress to the next Guild Rank"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(share * 100)}
            >
                <div
                    className="h-full rounded-full bg-brand"
                    style={{ width: `${share * 100}%` }}
                />
            </div>
            {!compact && (
                <ul
                    className="mt-1 flex flex-wrap gap-1"
                    aria-label="Guild Rank rewards"
                >
                    {r.milestones.map((m) => (
                        <li
                            key={m.rank}
                            title={`Rank ${m.rank}: ${m.reward}`}
                            className={cn(
                                'rounded px-1.5 text-[10px] leading-4 tabular-nums',
                                m.claimed
                                    ? 'bg-brand/25 text-brand'
                                    : 'bg-deep text-dim',
                            )}
                        >
                            {m.rank}
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}

export default function EpochGame({
    state,
    leaderboard,
}: {
    state: GameState;
    leaderboard: BoardRow[];
}) {
    const [c] = useState(() => {
        const p = readParams();

        return new EpochController(state, {
            requestedScale: p.scale,
            bot: p.bot,
        });
    });
    const [, setTick] = useState(0);
    const [deskTab, setDeskTab] = useState<DeskTab>('stone');
    const [phoneTab, setPhoneTab] = useState<PhoneTab>('workers');
    const [bulk, setBulk] = useState<Bulk>(1);
    const [sound, setSoundState] = useState(soundOn);
    const [full, setFull] = useState(false);
    const rootRef = useRef<HTMLDivElement>(null);
    const mobile = useIsMobile();
    const redraw = () => setTick((t) => t + 1);

    useEffect(() => {
        c.start();
        const id = window.setInterval(redraw, 100);
        const stopPreload = preloadRelics();

        return () => {
            window.clearInterval(id);
            stopPreload();
            c.stop();
        };
    }, [c]);

    // the Flint balance in the site header comes from the session; refresh it when ours changes
    const balance = c.server.balance;
    const firstBalance = useRef(balance);
    useEffect(() => {
        if (balance !== firstBalance.current) {
            firstBalance.current = balance;
            router.reload({ only: ['auth'] });
        }
    }, [balance]);

    useEffect(() => {
        const onChange = () =>
            setFull(
                document.fullscreenElement === rootRef.current &&
                    rootRef.current !== null,
            );
        document.addEventListener('fullscreenchange', onChange);

        return () => document.removeEventListener('fullscreenchange', onChange);
    }, []);

    const toggleFull = () => {
        const el = rootRef.current;
        if (!el) {
            return;
        }
        if (document.fullscreenElement) {
            void document.exitFullscreen().catch(() => setFull(false));

            return;
        }
        if (full) {
            setFull(false);

            return;
        }
        if (document.fullscreenEnabled && el.requestFullscreen) {
            el.requestFullscreen().catch(() => setFull(true));
        } else {
            // no Fullscreen API (iPhone): fill the window instead
            setFull(true);
        }
    };

    const skinItem = c.server.items.find(
        (i) => i.type === 'skin' && i.key === c.server.loadout.skin,
    );
    const skin: Skin = {
        key: c.server.loadout.skin,
        image: skinItem?.image ?? null,
        color: skinItem?.color ?? '#f2b544',
        accent: skinItem?.accent ?? '#e0703a',
    };
    const saved = performance.now() - c.savedAt < 1600 && c.savedAt > 0;

    const header = (
        <div className="flex items-center gap-3 border-b border-edge bg-panel/90 px-3 py-2 sm:px-4">
            <RankBar c={c} compact={mobile} />
            <span
                className={cn(
                    'text-xs text-dim transition-opacity duration-500',
                    saved ? 'opacity-100' : 'opacity-0',
                )}
                aria-live="polite"
                data-test="saved"
            >
                {saved ? 'Saved' : ''}
            </span>
            <span
                className="flex items-center gap-1.5 rounded-md border border-edge bg-deep/70 px-2.5 py-1 text-sm font-semibold text-brand tabular-nums"
                data-test="flint-balance"
                title="Flint"
            >
                <Gem className="size-4" aria-hidden="true" />
                {formatNumber(balance)}
                <span className="sr-only">Flint</span>
            </span>
            <button
                type="button"
                data-test="game-sound"
                aria-pressed={sound}
                aria-label={sound ? 'Sound on' : 'Sound off'}
                onClick={() => {
                    setSound(!sound);
                    setSoundState(!sound);
                    unlockAudio();
                }}
                className={cn(btn.base, btn.quiet, 'size-9')}
            >
                {sound ? (
                    <Volume2 className="size-4" />
                ) : (
                    <VolumeX className="size-4" />
                )}
            </button>
            <button
                type="button"
                data-test="game-fullscreen"
                aria-pressed={full}
                aria-label={full ? 'Leave full screen' : 'Full screen'}
                onClick={toggleFull}
                className={cn(btn.base, btn.quiet, 'size-9')}
            >
                {full ? (
                    <Minimize2 className="size-4" />
                ) : (
                    <Maximize2 className="size-4" />
                )}
            </button>
        </div>
    );

    const toasts = (
        <div
            className="pointer-events-none absolute inset-x-0 top-14 z-40 flex flex-col items-center gap-1.5 px-3"
            aria-live="polite"
        >
            {c.toasts.map((t) => (
                <p
                    key={t.id}
                    className="epoch-toast rounded-md border border-brand/50 bg-deep/90 px-3 py-1.5 text-sm text-ink shadow-lg"
                    data-test="game-toast"
                >
                    {t.text}
                </p>
            ))}
        </div>
    );

    const tabButton = (active: boolean) =>
        cn(
            'shrink-0 rounded-md px-3 py-1.5 text-sm font-semibold transition-colors',
            active
                ? 'btn-ember text-brand-ink'
                : 'text-dim hover:bg-deep hover:text-ink',
        );

    if (mobile) {
        return (
            <div
                ref={rootRef}
                data-test="epoch-game"
                className={cn(
                    'relative flex touch-manipulation flex-col overflow-hidden bg-canvas text-ink',
                    full
                        ? 'fixed inset-0 z-[60] h-[100svh]'
                        : 'h-[calc(100svh-3.5rem)] min-h-[34rem]',
                )}
            >
                <style>{STYLE}</style>
                {header}
                <div className="h-[55%] shrink-0">
                    <Scene
                        c={c}
                        skin={skin}
                        mobile
                        overlay={
                            <div className="absolute inset-x-2 bottom-2 z-30 flex flex-col items-center gap-1.5">
                                <BreakButton c={c} />
                                <div className="flex w-full items-end justify-between gap-2">
                                    <div className="pointer-events-none rounded-md bg-deep/75 px-2.5 py-1 text-xs backdrop-blur-sm">
                                        <span
                                            className="font-semibold text-brand tabular-nums"
                                            data-test="stat-rubble"
                                        >
                                            {formatNumber(c.engine.s.rubble)}
                                        </span>{' '}
                                        <span className="text-dim">
                                            Rubble ·
                                        </span>{' '}
                                        <span
                                            className="tabular-nums"
                                            data-test="stat-dps"
                                        >
                                            {formatNumber(c.engine.dps())}
                                        </span>
                                        <span className="text-dim"> / s</span>
                                    </div>
                                    <div className="pointer-events-none max-w-[55%] rounded-md bg-deep/75 px-2 py-1 backdrop-blur-sm">
                                        <EventFeed c={c} />
                                    </div>
                                </div>
                            </div>
                        }
                    />
                </div>
                <nav
                    className="flex shrink-0 gap-1 overflow-x-auto border-y border-edge bg-panel px-2 py-1.5"
                    aria-label="Game panels"
                >
                    {PHONE_TABS.map((t) => (
                        <button
                            key={t.key}
                            type="button"
                            data-test={`mtab-${t.key}`}
                            aria-pressed={phoneTab === t.key}
                            onClick={() => setPhoneTab(t.key)}
                            className={tabButton(phoneTab === t.key)}
                        >
                            {t.label}
                        </button>
                    ))}
                </nav>
                <div
                    className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3"
                    data-test={`mpanel-${phoneTab}`}
                >
                    {phoneTab === 'workers' && (
                        <Workers c={c} bulk={bulk} onBulk={setBulk} />
                    )}
                    {phoneTab === 'tools' && (
                        <div className="space-y-4">
                            <Tool c={c} bulk={bulk} onBulk={setBulk} showBulk />
                            <Rivals c={c} />
                        </div>
                    )}
                    {phoneTab === 'abilities' && (
                        <div className="space-y-4">
                            <Stats c={c} compact />
                            <Abilities c={c} />
                        </div>
                    )}
                    {phoneTab === 'workshop' && (
                        <Workshop c={c} onChange={redraw} />
                    )}
                    {phoneTab === 'relics' && <RelicsHall c={c} />}
                    {phoneTab === 'board' && <Board initial={leaderboard} />}
                </div>
                {toasts}
                <BreakDialog c={c} />
                <OfflineDialog c={c} />
            </div>
        );
    }

    return (
        <div
            ref={rootRef}
            data-test="epoch-game"
            className={cn(
                'relative flex touch-manipulation flex-col overflow-hidden border-edge bg-canvas text-ink',
                full
                    ? 'fixed inset-0 z-[60] h-[100svh]'
                    : 'h-[min(58rem,calc(100svh-6rem))] min-h-[38rem] rounded-xl border',
            )}
        >
            <style>{STYLE}</style>
            {header}
            <nav
                className="flex shrink-0 gap-1 border-b border-edge bg-panel/60 px-3 py-1.5"
                aria-label="Game panels"
            >
                {DESK_TABS.map((t) => (
                    <button
                        key={t.key}
                        type="button"
                        data-test={`tab-${t.key}`}
                        aria-pressed={deskTab === t.key}
                        onClick={() => setDeskTab(t.key)}
                        className={tabButton(deskTab === t.key)}
                    >
                        {t.label}
                    </button>
                ))}
            </nav>
            {deskTab === 'stone' ? (
                <div className="grid min-h-0 flex-1 grid-cols-[15rem_minmax(0,1fr)_20rem] xl:grid-cols-[17rem_minmax(0,1fr)_22rem]">
                    <aside className="min-h-0 space-y-5 overflow-y-auto border-r border-edge bg-panel/50 p-3">
                        <Stats c={c} />
                        <Abilities c={c} />
                    </aside>
                    <div className="relative min-h-0">
                        <Scene c={c} skin={skin} mobile={false} />
                    </div>
                    <aside className="min-h-0 space-y-5 overflow-y-auto border-l border-edge bg-panel/50 p-3">
                        <Workers c={c} bulk={bulk} onBulk={setBulk} />
                        <Tool c={c} bulk={bulk} onBulk={setBulk} />
                        <Rivals c={c} />
                    </aside>
                </div>
            ) : (
                <div className="min-h-0 flex-1 overflow-y-auto p-4 lg:p-6">
                    {deskTab === 'workshop' && (
                        <Workshop c={c} onChange={redraw} />
                    )}
                    {deskTab === 'relics' && <RelicsHall c={c} />}
                    {deskTab === 'board' && <Board initial={leaderboard} />}
                </div>
            )}
            <div className="flex min-h-16 shrink-0 items-center justify-between gap-4 border-t border-edge bg-panel/80 px-4 py-2">
                <EventFeed c={c} />
                <BreakButton c={c} className="shrink-0" />
            </div>
            {toasts}
            <BreakDialog c={c} />
            <OfflineDialog c={c} />
        </div>
    );
}
