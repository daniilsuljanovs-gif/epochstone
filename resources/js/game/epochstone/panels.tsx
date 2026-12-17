/**
 * Side panels of the stone: numbers, abilities and the Time Flask (left), workers, the tool and
 * the rival guilds (right), the event line and the Break the Age button (bottom).
 */
// The engine changes outside React; the screen redraws on a timer, so no automatic memoisation here.
'use no memo';

import {
    Flame,
    FlaskConical,
    Hammer,
    Lock,
    Mountain,
    Music,
    Sparkles,
    Zap,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { Art, art, tint } from './art';
import type { EpochController } from './controller';
import {
    ECON,
    ageInfo,
    dps,
    echoGain,
    echoMult,
    formatDuration,
    formatNumber,
    maxAfford,
    nextMilestone,
} from './economy';
import type { AbilityKey } from './engine';
import { ABILITIES } from './engine';
import { sfx } from './sound';

export type Bulk = 1 | 10 | 100 | 'max';

export const btn = {
    base: 'inline-flex items-center justify-center gap-1.5 rounded-md text-sm font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-brand/70 disabled:cursor-not-allowed disabled:opacity-45',
    gold: 'btn-ember text-brand-ink',
    quiet: 'border border-edge bg-panel/80 text-ink hover:border-brand/60',
};

export function realSeconds(c: EpochController, gameSeconds: number): number {
    return gameSeconds / (c.timescale || 1);
}

function Stat({
    label,
    value,
    test,
    hint,
}: {
    label: string;
    value: string;
    test: string;
    hint?: string;
}) {
    return (
        <div className="flex items-baseline justify-between gap-2">
            <dt className="text-xs tracking-wide text-dim uppercase">
                {label}
            </dt>
            <dd
                className="text-right font-semibold text-ink tabular-nums"
                data-test={test}
            >
                {value}
                {hint && (
                    <span className="ml-1 text-xs font-normal text-dim">
                        {hint}
                    </span>
                )}
            </dd>
        </div>
    );
}

export function Stats({
    c,
    compact = false,
}: {
    c: EpochController;
    compact?: boolean;
}) {
    const e = c.engine;
    const mult = echoMult(e.s.echoes, e.s.mods.long_memory);

    return (
        <div>
            <p className="text-xs tracking-wide text-dim uppercase">Rubble</p>
            <p
                className={cn(
                    'font-display font-semibold text-brand tabular-nums',
                    compact ? 'text-2xl' : 'text-3xl',
                )}
                data-test="stat-rubble"
            >
                {formatNumber(e.s.rubble)}
            </p>
            <dl className="mt-3 space-y-1.5 text-sm">
                <Stat
                    label="Damage / s"
                    value={formatNumber(e.dps())}
                    test="stat-dps"
                />
                <Stat
                    label="Strike"
                    value={formatNumber(e.click())}
                    test="stat-click"
                />
                <Stat
                    label="Echoes"
                    value={formatNumber(e.s.echoes)}
                    hint={`×${mult.toFixed(2)}`}
                    test="stat-echoes"
                />
            </dl>
        </div>
    );
}

const ABILITY_META: Record<
    AbilityKey,
    { title: string; icon: ReactNode; effect: string }
> = {
    fire_rush: {
        title: 'Fire Rush',
        icon: <Flame className="size-4" />,
        effect: `Strikes ×${ECON.abilities.fire_rush.click_mult} for ${ECON.abilities.fire_rush.duration} s`,
    },
    work_song: {
        title: 'Work Song',
        icon: <Music className="size-4" />,
        effect: `Workers ×${ECON.abilities.work_song.dps_mult} for ${ECON.abilities.work_song.duration} s`,
    },
    rockfall: {
        title: 'Rockfall',
        icon: <Mountain className="size-4" />,
        effect: `${ECON.abilities.rockfall.dps_seconds} s of damage at once`,
    },
    tireless_hands: {
        title: 'Tireless Hands',
        icon: <Hammer className="size-4" />,
        effect: `${ECON.abilities.tireless_hands.auto_per_second} strikes / s for ${ECON.abilities.tireless_hands.duration} s`,
    },
};

export function Abilities({ c }: { c: EpochController }) {
    const e = c.engine;

    return (
        <div className="space-y-2" data-test="abilities">
            <p className="text-xs tracking-wide text-dim uppercase">
                Abilities
            </p>
            {ABILITIES.map((key) => {
                const meta = ABILITY_META[key];
                const owned = e.hasAbility(key);
                const activeNow = e.abilityActive(key);
                const wait = e.abilityReadyIn(key);
                const item = c.server.items.find((i) => i.key === key);
                let status: string;
                if (!owned) {
                    status =
                        key === 'fire_rush'
                            ? `Opens in the ${ageInfo(ECON.abilities.fire_rush.from_age).name}`
                            : item?.next_price
                              ? `Workshop · ${formatNumber(item.next_price)} Flint`
                              : 'Workshop';
                } else if (activeNow) {
                    status = `Active · ${Math.ceil(realSeconds(c, (e.s.abilities_used[key] ?? 0) + ECON.abilities[key].duration - e.s.clock))} s`;
                } else if (wait > 0) {
                    status = `Ready in ${formatDuration(realSeconds(c, wait))}`;
                } else {
                    status = 'Ready';
                }

                return (
                    <button
                        key={key}
                        type="button"
                        data-test={`ability-${key}`}
                        disabled={!owned || wait > 0}
                        onClick={() => c.useAbility(key)}
                        className={cn(
                            btn.base,
                            btn.quiet,
                            'w-full justify-start px-2.5 py-2 text-left',
                            activeNow && 'border-brand bg-brand/15',
                        )}
                    >
                        <span
                            className={cn(
                                'grid size-8 shrink-0 place-items-center rounded-md',
                                owned
                                    ? 'bg-brand/20 text-brand'
                                    : 'bg-deep text-dim',
                            )}
                        >
                            {owned ? meta.icon : <Lock className="size-4" />}
                        </span>
                        <span className="min-w-0 flex-1">
                            <span className="block truncate">{meta.title}</span>
                            <span className="block truncate text-xs font-normal text-dim">
                                {owned ? meta.effect : status}
                            </span>
                        </span>
                        {owned && (
                            <span className="shrink-0 text-xs font-normal text-dim tabular-nums">
                                {status}
                            </span>
                        )}
                    </button>
                );
            })}
            <button
                type="button"
                data-test="use-flask"
                disabled={e.s.flasks <= 0}
                onClick={() => c.useFlask()}
                className={cn(
                    btn.base,
                    btn.quiet,
                    'w-full justify-start px-2.5 py-2 text-left',
                )}
            >
                <span className="grid size-8 shrink-0 place-items-center rounded-md bg-[#5aa9e6]/20 text-[#9fd0f5]">
                    <FlaskConical className="size-4" />
                </span>
                <span className="min-w-0 flex-1">
                    <span className="block">Time Flask</span>
                    <span className="block text-xs font-normal text-dim">
                        {e.s.flasks > 0
                            ? `${ECON.shop.time_flask.dps_seconds / 3600} h of damage at once`
                            : 'None left · Workshop'}
                    </span>
                </span>
                <span
                    className="shrink-0 text-xs font-normal text-dim tabular-nums"
                    data-test="flask-count"
                >
                    ×{e.s.flasks}
                </span>
            </button>
        </div>
    );
}

export function BulkSwitch({
    bulk,
    onBulk,
}: {
    bulk: Bulk;
    onBulk: (b: Bulk) => void;
}) {
    const options: Bulk[] = [1, 10, 100, 'max'];

    return (
        <div
            className="inline-flex rounded-md border border-edge bg-deep/70 p-0.5"
            role="group"
            aria-label="How many to hire"
        >
            {options.map((o) => (
                <button
                    key={String(o)}
                    type="button"
                    data-test={`bulk-${o}`}
                    aria-pressed={bulk === o}
                    onClick={() => onBulk(o)}
                    className={cn(
                        'rounded px-2.5 py-1 text-xs font-semibold transition-colors',
                        bulk === o
                            ? 'bg-brand text-brand-ink'
                            : 'text-dim hover:text-ink',
                    )}
                >
                    {o === 'max' ? 'Max' : `x${o}`}
                </button>
            ))}
        </div>
    );
}

export function Workers({
    c,
    bulk,
    onBulk,
}: {
    c: EpochController;
    bulk: Bulk;
    onBulk: (b: Bulk) => void;
}) {
    const e = c.engine;
    const info = e.info;
    const active = e.active();

    return (
        <div data-test="workers">
            <div className="mb-2 flex items-center justify-between gap-2">
                <p className="text-xs tracking-wide text-dim uppercase">
                    Workers
                </p>
                <BulkSwitch bulk={bulk} onBulk={onBulk} />
            </div>
            <ul className="space-y-1.5">
                {info.workers.map((name, i) => {
                    const k = e.s.workers[i];
                    const count =
                        bulk === 'max'
                            ? maxAfford(i, k, e.s.rubble, e.s.age)
                            : bulk;
                    const price = e.workerPrice(i, Math.max(1, count));
                    const can = count > 0 && price <= e.s.rubble * (1 + 1e-12);
                    const next = nextMilestone(k);
                    const only = [0, 0, 0, 0, 0];
                    only[i] = Math.max(1, k);
                    const each =
                        dps(only, e.s.age, e.s.echoes, e.s.mods, active) /
                        Math.max(1, k);

                    return (
                        <li
                            key={i}
                            data-test={`worker-${i}`}
                            className="flex items-center gap-2 rounded-md border border-edge bg-panel/70 p-1.5"
                        >
                            <Art
                                src={art.worker(info.group, i + 1)}
                                alt=""
                                className="size-11 shrink-0 rounded object-contain"
                                style={{ filter: tint(info.light) }}
                            />
                            <div className="min-w-0 flex-1">
                                <p className="flex items-baseline gap-1.5 text-sm font-semibold text-ink">
                                    <span className="truncate">{name}</span>
                                    <span
                                        className="shrink-0 text-xs text-brand tabular-nums"
                                        data-test={`worker-count-${i}`}
                                    >
                                        ×{k}
                                    </span>
                                </p>
                                <p className="truncate text-xs text-dim">
                                    {formatNumber(each)} / s each ·{' '}
                                    {next
                                        ? `Next: ×${ECON.milestone_mult} at ${next}`
                                        : 'All milestones reached'}
                                </p>
                            </div>
                            <button
                                type="button"
                                data-test={`hire-${i}`}
                                disabled={!can}
                                onClick={() => {
                                    if (
                                        e.hire(
                                            i,
                                            bulk === 'max' ? 'max' : bulk,
                                        ) > 0
                                    ) {
                                        sfx('buy');
                                    }
                                }}
                                className={cn(
                                    btn.base,
                                    btn.gold,
                                    'min-w-[5.5rem] flex-col gap-0 px-2 py-1 leading-tight',
                                )}
                            >
                                <span className="text-xs">
                                    Hire{' '}
                                    {bulk === 'max' ? `×${count}` : `×${bulk}`}
                                </span>
                                <span className="text-xs font-normal tabular-nums">
                                    {formatNumber(price)}
                                </span>
                            </button>
                        </li>
                    );
                })}
            </ul>
        </div>
    );
}

function toolCount(c: EpochController, bulk: Bulk): number {
    const e = c.engine;
    if (bulk !== 'max') {
        return bulk;
    }
    let n = 0;
    while (n < 1000 && e.toolPrice(n + 1) <= e.s.rubble) {
        n++;
    }

    return n;
}

export function Tool({
    c,
    bulk,
    onBulk,
    showBulk = false,
}: {
    c: EpochController;
    bulk: Bulk;
    onBulk: (b: Bulk) => void;
    showBulk?: boolean;
}) {
    const e = c.engine;
    const info = e.info;
    const count = toolCount(c, bulk);
    const price = e.toolPrice(Math.max(1, count));
    const can = count > 0 && price <= e.s.rubble * (1 + 1e-12);
    const toNextDouble =
        ECON.tool.double_every - (e.s.tool % ECON.tool.double_every);

    return (
        <div data-test="tool">
            <div className="mb-2 flex items-center justify-between gap-2">
                <p className="text-xs tracking-wide text-dim uppercase">Tool</p>
                {showBulk && <BulkSwitch bulk={bulk} onBulk={onBulk} />}
            </div>
            <div className="flex items-center gap-3 rounded-md border border-edge bg-panel/70 p-2">
                <Art
                    src={art.tool(info.art)}
                    alt={info.tool}
                    className="h-14 w-11 shrink-0 object-contain"
                />
                <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-ink">
                        {info.tool}
                    </p>
                    <p className="text-xs text-dim">
                        Level{' '}
                        <span
                            className="text-brand tabular-nums"
                            data-test="tool-level"
                        >
                            {e.s.tool}
                        </span>{' '}
                        · ×2 in {toNextDouble}
                    </p>
                </div>
                <button
                    type="button"
                    data-test="tool-upgrade"
                    disabled={!can}
                    onClick={() => {
                        if (e.upgradeTool(bulk === 'max' ? 'max' : bulk) > 0) {
                            sfx('buy');
                        }
                    }}
                    className={cn(
                        btn.base,
                        btn.gold,
                        'min-w-[5.5rem] flex-col gap-0 px-2 py-1 leading-tight',
                    )}
                >
                    <span className="text-xs">Upgrade ×{count}</span>
                    <span className="text-xs font-normal tabular-nums">
                        {formatNumber(price)}
                    </span>
                </button>
            </div>
        </div>
    );
}

export function Rivals({ c }: { c: EpochController }) {
    const e = c.engine;

    return (
        <div data-test="rivals">
            <p className="mb-2 text-xs tracking-wide text-dim uppercase">
                Rival faces
            </p>
            <ul className="space-y-1.5">
                <li className="flex items-center gap-2 text-sm">
                    <span className="grid size-7 shrink-0 place-items-center rounded-full border border-brand/60 bg-brand/15 text-[10px] font-bold text-brand">
                        You
                    </span>
                    <span className="min-w-0 flex-1 truncate text-ink">
                        Hollow Guild
                    </span>
                    <span className="shrink-0 text-xs text-dim tabular-nums">
                        {e.info.short} · {Math.floor(e.progress() * 100)}%
                    </span>
                </li>
                {c.server.rivals.map((r) => (
                    <li
                        key={r.key}
                        className="text-sm"
                        data-test={`rival-${r.key}`}
                    >
                        <div className="flex items-center gap-2">
                            {r.image ? (
                                <Art
                                    src={r.image}
                                    alt=""
                                    className="size-7 shrink-0 rounded-full object-contain"
                                    style={{
                                        boxShadow: `0 0 0 1px ${r.color}`,
                                    }}
                                />
                            ) : (
                                <span
                                    aria-hidden="true"
                                    className="size-7 shrink-0 rounded-full"
                                    style={{ background: r.color }}
                                />
                            )}
                            <span className="min-w-0 flex-1 truncate text-ink">
                                {r.name}
                            </span>
                            <span className="shrink-0 text-xs text-dim tabular-nums">
                                {r.label} · {Math.floor(r.crack)}%
                            </span>
                        </div>
                        <div className="mt-1 ml-9 h-1 overflow-hidden rounded-full bg-deep">
                            <div
                                className="h-full rounded-full"
                                style={{
                                    width: `${Math.min(100, Math.max(0, r.crack))}%`,
                                    background: r.color,
                                }}
                            />
                        </div>
                    </li>
                ))}
            </ul>
        </div>
    );
}

/** Lines under the stone: what is open now and what comes next. */
export function eventLines(
    c: EpochController,
): { key: string; text: string; hot: boolean }[] {
    const e = c.engine;
    const out: { key: string; text: string; hot: boolean }[] = [];
    const a = e.active();
    if (e.openSpark() >= 0) {
        out.push({
            key: 'spark',
            text: 'An Echo Spark is on the stone',
            hot: true,
        });
    }
    if (e.openFault() >= 0) {
        out.push({
            key: 'fault',
            text: 'Fault Line open: strike it',
            hot: true,
        });
    } else {
        const next = e.nextFaultIn();
        if (next > 0) {
            out.push({
                key: 'fault',
                text: `Fault Line in ${Math.ceil(realSeconds(c, next))} s`,
                hot: false,
            });
        }
    }
    const g = e.openGeode();
    if (g >= 0) {
        out.push({
            key: 'geode',
            text: `Geode Pocket: ${e.geodeHitsOf(g)} of ${ECON.events.geode.hits}`,
            hot: true,
        });
    }
    if (a.quake) {
        out.push({ key: 'quake', text: 'Quake Night', hot: true });
    }
    if (a.vein) {
        out.push({ key: 'vein', text: 'Hardened Vein', hot: true });
    }
    if (a.sharpStart) {
        out.push({
            key: 'sharp',
            text: 'Sharp Start: all damage ×2',
            hot: false,
        });
    }

    return out;
}

export function EventFeed({ c }: { c: EpochController }) {
    const lines = eventLines(c);

    return (
        <ul
            className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:text-sm"
            data-test="event-feed"
            aria-live="polite"
        >
            {lines.map((l) => (
                <li
                    key={l.key}
                    className={cn(
                        'flex items-center gap-1.5',
                        l.hot ? 'text-brand' : 'text-dim',
                    )}
                >
                    {l.hot ? (
                        <Sparkles className="size-3.5" />
                    ) : (
                        <Zap className="size-3.5" />
                    )}
                    {l.text}
                </li>
            ))}
        </ul>
    );
}

export function BreakButton({
    c,
    className,
}: {
    c: EpochController;
    className?: string;
}) {
    const e = c.engine;
    if (!e.broken()) {
        return null;
    }
    const wait = c.breakWait();
    const gain = echoGain(e.s.age, e.s.earned_age, e.s.mods);
    const before = echoMult(e.s.echoes, e.s.mods.long_memory);
    const after = echoMult(e.s.echoes + gain, e.s.mods.long_memory);

    return (
        <div className={cn('flex flex-col items-center gap-1', className)}>
            <button
                type="button"
                data-test="break-age"
                disabled={wait > 0 || !!c.breakView}
                onClick={() => c.breakAge()}
                className={cn(
                    btn.base,
                    btn.gold,
                    'epoch-glow px-6 py-2.5 font-display text-base tracking-wide',
                )}
            >
                {wait > 0
                    ? `Break the Age in ${formatDuration(realSeconds(c, wait))}`
                    : 'Break the Age'}
            </button>
            <p className="text-xs text-dim tabular-nums">
                +{gain} Echoes · ×{before.toFixed(2)} → ×{after.toFixed(2)}
            </p>
            {c.breakError && (
                <p className="text-xs text-[#f0a08a]">{c.breakError}</p>
            )}
        </div>
    );
}
