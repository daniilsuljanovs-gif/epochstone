/**
 * Workshop (Flint purchases), Hall of Relics and Board tabs. Prices, ownership and conditions
 * come from the server; the client only asks and shows the answer.
 */
// The engine changes outside React; the screen redraws on a timer, so no automatic memoisation here.
'use no memo';

import { Check, Lock } from 'lucide-react';
import { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';
import { gameApi } from './api';
import { Art, art, relicIsSecond } from './art';
import type { EpochController } from './controller';
import { formatDuration, formatNumber } from './economy';
import { btn } from './panels';
import type { BoardRow, Item, ItemType } from './types';

const SECTIONS: { type: ItemType; title: string; note: string }[] = [
    {
        type: 'upgrade',
        title: 'Permanent upgrades',
        note: 'Kept through every age.',
    },
    {
        type: 'ability',
        title: 'Abilities',
        note: 'Bought once, used with a cooldown.',
    },
    {
        type: 'perk',
        title: 'Perks',
        note: 'One perk is on at a time. Change it between ages.',
    },
    {
        type: 'skin',
        title: "Breaker's Marks",
        note: 'The look of your strike: sparks, numbers and the tool by the cursor.',
    },
    {
        type: 'flask',
        title: 'Supplies',
        note: 'Used from the Abilities panel.',
    },
];

function ItemCard({
    c,
    item,
    onDone,
}: {
    c: EpochController;
    item: Item;
    onDone: () => void;
}) {
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const balance = c.server.balance;
    const price = item.next_price;
    const forSale = item.award === null && price !== null;
    const maxed = item.type === 'upgrade' && item.level >= item.max_level;
    const canBuy =
        forSale &&
        !maxed &&
        !(item.type !== 'upgrade' && item.type !== 'flask' && item.owned);
    const short = price !== null && price > balance ? price - balance : 0;
    const equipSlot =
        item.type === 'skin' ? 'skin' : item.type === 'perk' ? 'perk' : null;

    const run = async (job: () => Promise<string | null>) => {
        setBusy(true);
        setError(null);
        const msg = await job();
        setBusy(false);
        setError(msg);
        onDone();
    };

    return (
        <li
            data-test={`item-${item.key}`}
            className={cn(
                'flex gap-3 rounded-lg border bg-panel/70 p-3',
                item.equipped ? 'border-brand/70' : 'border-edge',
            )}
        >
            <div className="relative shrink-0">
                {item.image ? (
                    <Art
                        src={item.image}
                        alt=""
                        className={cn(
                            'size-14 rounded-md object-contain',
                            !item.owned &&
                                item.award !== null &&
                                'opacity-60 grayscale',
                        )}
                    />
                ) : (
                    <span
                        aria-hidden="true"
                        className="block size-14 rounded-md border border-edge"
                        style={{
                            background: `radial-gradient(circle, ${item.color ?? '#5a4f47'}, ${item.accent ?? '#2a231e'})`,
                        }}
                    />
                )}
                {item.color && (
                    <span
                        className="absolute -right-1 -bottom-1 size-4 rounded-full border border-deep"
                        style={{
                            background: `linear-gradient(135deg, ${item.color}, ${item.accent ?? item.color})`,
                        }}
                    />
                )}
            </div>
            <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-baseline gap-x-2 text-sm font-semibold text-ink">
                    {item.title}
                    {item.type === 'upgrade' && (
                        <span className="text-xs font-normal text-dim tabular-nums">
                            Level {item.level} / {item.max_level}
                        </span>
                    )}
                    {item.equipped && (
                        <span className="text-xs font-normal text-brand">
                            Equipped
                        </span>
                    )}
                </p>
                <p className="mt-0.5 text-xs text-dim">{item.description}</p>
                {item.type === 'flask' && (
                    <p className="mt-0.5 text-xs text-dim tabular-nums">
                        {item.stock !== undefined && (
                            <>In stock: {item.stock}</>
                        )}
                        {item.left_today !== undefined && (
                            <> · {item.left_today} left today</>
                        )}
                    </p>
                )}
                {!item.owned && item.condition && (
                    <p className="mt-1 flex items-center gap-1 text-xs text-dim">
                        <Lock className="size-3" /> {item.condition}
                    </p>
                )}
                <div className="mt-2 flex flex-wrap items-center gap-2">
                    {canBuy && (
                        <button
                            type="button"
                            data-test={`buy-${item.key}`}
                            disabled={busy || short > 0}
                            onClick={() => run(() => c.purchase(item.key))}
                            className={cn(
                                btn.base,
                                btn.gold,
                                'px-3 py-1.5 text-xs',
                            )}
                        >
                            Buy · {formatNumber(price ?? 0)} Flint
                        </button>
                    )}
                    {maxed && (
                        <span className="text-xs text-dim">Max level</span>
                    )}
                    {item.owned && item.type === 'ability' && (
                        <span className="flex items-center gap-1 text-xs text-brand">
                            <Check className="size-3.5" /> Owned
                        </span>
                    )}
                    {item.owned && equipSlot && !item.equipped && (
                        <button
                            type="button"
                            data-test={`equip-${item.key}`}
                            disabled={busy}
                            onClick={() =>
                                run(() => c.equip(equipSlot, item.key))
                            }
                            className={cn(
                                btn.base,
                                btn.quiet,
                                'px-3 py-1.5 text-xs',
                            )}
                        >
                            Equip
                        </button>
                    )}
                    {item.award !== null && !item.owned && (
                        <span className="text-xs text-dim">Not sold</span>
                    )}
                </div>
                {canBuy && short > 0 && (
                    <p className="mt-1 text-xs text-dim">
                        Not enough Flint. You need {formatNumber(short)} more.
                    </p>
                )}
                {error && (
                    <p
                        className="mt-1 text-xs text-[#f0a08a]"
                        data-test="shop-error"
                        role="alert"
                    >
                        {error}
                    </p>
                )}
            </div>
        </li>
    );
}

export function Workshop({
    c,
    onChange,
}: {
    c: EpochController;
    onChange: () => void;
}) {
    const { balance, earn, items } = c.server;

    return (
        <div data-test="panel-workshop" className="space-y-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="font-display text-xl text-ink">Workshop</h2>
                <p className="text-sm text-dim">
                    <span
                        className="font-semibold text-brand tabular-nums"
                        data-test="workshop-balance"
                    >
                        {formatNumber(balance)}
                    </span>{' '}
                    Flint · earned today {formatNumber(earn.today)} of{' '}
                    {formatNumber(earn.daily_cap)}
                </p>
            </div>
            {SECTIONS.map((s) => {
                const list = items.filter((i) => i.type === s.type);
                if (list.length === 0) {
                    return null;
                }

                return (
                    <section key={s.type}>
                        <h3 className="text-sm font-semibold tracking-wide text-ink uppercase">
                            {s.title}
                        </h3>
                        <p className="mb-2 text-xs text-dim">{s.note}</p>
                        <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                            {list.map((item) => (
                                <ItemCard
                                    key={item.key}
                                    c={c}
                                    item={item}
                                    onDone={onChange}
                                />
                            ))}
                        </ul>
                    </section>
                );
            })}
        </div>
    );
}

export function RelicsHall({ c }: { c: EpochController }) {
    const relics = c.server.relics;
    const open = relics.filter((r) => r.unlocked).length;

    return (
        <div data-test="panel-relics">
            <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="font-display text-xl text-ink">
                    Hall of Relics
                </h2>
                <p className="text-sm text-dim">
                    {open} of {relics.length} on display
                </p>
            </div>
            <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
                {relics.map((r) => {
                    const second = relicIsSecond(r.age, r.special);
                    const src = r.special
                        ? art.heart
                        : r.image || art.relic(r.age);

                    return (
                        <li
                            key={`${r.age}-${r.special ? 'h' : 'r'}`}
                            data-test={`relic-${r.age}${r.special ? '-heart' : ''}`}
                            className="flex flex-col items-center rounded-lg border border-edge bg-panel/60 p-2 text-center"
                        >
                            <div
                                className={cn(
                                    'grid h-24 w-full place-items-center rounded-md',
                                    r.special &&
                                        'border-2 border-brand/70 bg-deep/70 p-1',
                                )}
                                style={
                                    r.unlocked
                                        ? {
                                              background: `radial-gradient(circle at 50% 60%, ${r.light}33, transparent 70%)`,
                                          }
                                        : undefined
                                }
                            >
                                <Art
                                    src={src}
                                    alt={r.unlocked ? r.name : ''}
                                    className="h-full max-w-full object-contain"
                                    style={{
                                        filter: r.unlocked
                                            ? second
                                                ? `drop-shadow(0 0 10px ${r.light}) saturate(1.2)`
                                                : `drop-shadow(0 4px 6px rgba(0,0,0,0.5))`
                                            : 'brightness(0) opacity(0.55)',
                                    }}
                                />
                            </div>
                            <p
                                className={cn(
                                    'mt-1.5 text-xs leading-tight',
                                    r.unlocked ? 'text-ink' : 'text-dim',
                                )}
                            >
                                {r.unlocked ? r.name : `Age ${r.age}`}
                            </p>
                        </li>
                    );
                })}
            </ul>
        </div>
    );
}

export function Board({ initial }: { initial: BoardRow[] }) {
    const [period, setPeriod] = useState<'week' | 'all'>('week');
    const [rows, setRows] = useState<BoardRow[]>(initial);
    const [fastest, setFastest] = useState<number | null>(null);
    const [error, setError] = useState(false);

    useEffect(() => {
        let alive = true;
        gameApi
            .leaderboard(period)
            .then((res) => {
                if (alive) {
                    setRows(res.rows);
                    setFastest(res.fastest_age10);
                    setError(false);
                }
            })
            .catch(() => alive && setError(true));

        return () => {
            alive = false;
        };
    }, [period]);

    return (
        <div data-test="panel-board">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-xl text-ink">
                    Deepest strike
                </h2>
                <div
                    className="inline-flex rounded-md border border-edge bg-deep/70 p-0.5"
                    role="group"
                    aria-label="Period"
                >
                    {(['week', 'all'] as const).map((p) => (
                        <button
                            key={p}
                            type="button"
                            data-test={`board-${p}`}
                            aria-pressed={period === p}
                            onClick={() => setPeriod(p)}
                            className={cn(
                                'rounded px-3 py-1 text-xs font-semibold',
                                period === p
                                    ? 'bg-brand text-brand-ink'
                                    : 'text-dim hover:text-ink',
                            )}
                        >
                            {p === 'week' ? 'This week' : 'All time'}
                        </button>
                    ))}
                </div>
            </div>
            <p className="mb-2 text-xs text-dim">
                Depth is the age plus how much of its Crust is gone.
                {period === 'week' &&
                    ' The weekly board starts again every Monday at 00:00 UTC.'}
                {fastest !== null && (
                    <> Your fastest Age 10: {formatDuration(fastest)}.</>
                )}
            </p>
            {error && (
                <p className="mb-2 text-xs text-[#f0a08a]">
                    Could not load the board. Try again later.
                </p>
            )}
            <div className="overflow-x-auto">
                <table className="w-full text-sm" data-test="leaderboard">
                    <thead>
                        <tr className="border-b border-edge text-left text-xs tracking-wide text-dim uppercase">
                            <th className="py-1.5 pr-2 font-medium">#</th>
                            <th className="py-1.5 pr-2 font-medium">Name</th>
                            <th className="py-1.5 pr-2 font-medium">Age</th>
                            <th className="py-1.5 pr-2 text-right font-medium">
                                Crack
                            </th>
                            <th className="py-1.5 text-right font-medium">
                                Echoes
                            </th>
                        </tr>
                    </thead>
                    <tbody>
                        {rows.map((r) => (
                            <tr
                                key={`${r.place}-${r.key}`}
                                data-test={r.is_you ? 'board-you' : undefined}
                                className={cn(
                                    'border-b border-edge/50',
                                    r.is_you && 'bg-brand/15 text-brand',
                                )}
                            >
                                <td className="py-1.5 pr-2 tabular-nums">
                                    {r.place}
                                </td>
                                <td className="py-1.5 pr-2">
                                    <span className="flex items-center gap-2">
                                        {r.image ? (
                                            <Art
                                                src={r.image}
                                                alt=""
                                                className="size-6 shrink-0 rounded-full object-contain"
                                                style={
                                                    r.frame
                                                        ? {
                                                              boxShadow: `0 0 0 2px ${r.frame}`,
                                                          }
                                                        : undefined
                                                }
                                            />
                                        ) : (
                                            <span
                                                className="size-6 shrink-0 rounded-full bg-edge"
                                                style={
                                                    r.frame
                                                        ? {
                                                              boxShadow: `0 0 0 2px ${r.frame}`,
                                                          }
                                                        : undefined
                                                }
                                            />
                                        )}
                                        <span className="min-w-0">
                                            <span
                                                className={cn(
                                                    'block truncate',
                                                    r.is_you
                                                        ? 'font-semibold'
                                                        : 'text-ink',
                                                )}
                                            >
                                                {r.name}
                                            </span>
                                            {r.title && (
                                                <span className="block truncate text-xs text-dim">
                                                    {r.title}
                                                </span>
                                            )}
                                        </span>
                                    </span>
                                </td>
                                <td className="py-1.5 pr-2 whitespace-nowrap">
                                    {r.label}
                                </td>
                                <td className="py-1.5 pr-2 text-right tabular-nums">
                                    {Math.floor(r.crack)}%
                                </td>
                                <td className="py-1.5 text-right tabular-nums">
                                    {formatNumber(r.echoes)}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
