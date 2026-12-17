import { Check, Gift } from 'lucide-react';
import { formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { Item, Ship, State } from './types';

/**
 * Ship level bar: level = sum of upgrade levels, milestone ticks with their fixed rewards.
 * The server grants the rewards; this only shows them.
 */
export default function ShipLevel({
    ship,
    className,
    dark = false,
}: {
    ship: Ship;
    className?: string;
    /** On the dark arena overlay instead of a card. */
    dark?: boolean;
}) {
    const pct = (level: number) =>
        Math.min(100, (level / Math.max(1, ship.max_level)) * 100);
    const next = ship.milestones.find((m) => !m.claimed);
    const muted = dark ? 'text-slate-400' : 'text-muted-foreground';

    return (
        <div className={className} data-test="ship-level">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
                <span className="font-semibold">
                    Ship level {ship.level}
                    <span className={cn('font-normal', muted)}>
                        {' '}
                        / {ship.max_level}
                    </span>
                </span>
                <span className={cn('text-xs', muted)}>
                    {next
                        ? `Level ${next.level}: ${next.reward}`
                        : 'All level rewards collected'}
                </span>
            </div>
            <div
                className={cn(
                    'relative mt-2 h-2.5 rounded-full',
                    dark ? 'bg-slate-800' : 'bg-muted',
                )}
                role="progressbar"
                aria-label="Ship level"
                aria-valuemin={0}
                aria-valuemax={ship.max_level}
                aria-valuenow={ship.level}
            >
                <div
                    className="h-full rounded-full bg-gradient-to-r from-amber-500 to-teal-400 transition-[width] duration-500"
                    style={{ width: `${pct(ship.level)}%` }}
                />
                {ship.milestones.map((m) => (
                    <span
                        key={m.level}
                        className={cn(
                            'absolute top-1/2 flex size-4 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2',
                            m.claimed
                                ? 'border-teal-300 bg-teal-500 text-black'
                                : dark
                                  ? 'border-slate-500 bg-slate-900 text-slate-300'
                                  : 'border-border bg-card text-muted-foreground',
                        )}
                        style={{ left: `${pct(m.level)}%` }}
                        title={`Level ${m.level}: ${m.reward}`}
                    >
                        {m.claimed ? (
                            <Check className="size-2.5" />
                        ) : (
                            <Gift className="size-2.5" />
                        )}
                    </span>
                ))}
            </div>
            <ul
                className={cn(
                    'mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs',
                    muted,
                )}
            >
                {ship.milestones.map((m) => (
                    <li
                        key={m.level}
                        className={cn(m.claimed && 'line-through opacity-70')}
                        data-test={`milestone-${m.level}`}
                    >
                        Lv {m.level}: {m.reward}
                        {m.claimed ? ' (received)' : ''}
                    </li>
                ))}
            </ul>
        </div>
    );
}

/** Name of the next purchase of an item, e.g. "Ion Thrusters level 1". */
export function purchaseLabel(item: Item): string {
    return item.type === 'upgrade'
        ? `${item.title} level ${item.level + 1}`
        : item.title;
}

/**
 * What the balance already pays for (cheapest first, at most `limit`), or, when nothing
 * fits, the cheapest next purchase and how much is missing.
 */
export function affordability(
    state: State,
    limit = 2,
): { affordable: Item[]; cheapest: Item | null; missing: number } {
    const buyable = state.items
        .filter(
            (i) =>
                i.next_price !== null && i.next_price > 0 && i.type !== 'life',
        )
        .sort((a, b) => (a.next_price ?? 0) - (b.next_price ?? 0));
    const affordable = buyable
        .filter((i) => (i.next_price ?? 0) <= state.balance)
        .slice(0, limit);
    const cheapest = buyable[0] ?? null;

    return {
        affordable,
        cheapest,
        missing: cheapest
            ? Math.max(0, (cheapest.next_price ?? 0) - state.balance)
            : 0,
    };
}

export function AffordLine({
    state,
    coin,
    className,
}: {
    state: State;
    coin: string;
    className?: string;
}) {
    const { affordable, cheapest, missing } = affordability(state);
    if (affordable.length > 0) {
        return (
            <p className={className} data-test="afford">
                Enough for{' '}
                <strong>{affordable.map(purchaseLabel).join(' or ')}</strong>.
            </p>
        );
    }
    if (cheapest) {
        return (
            <p className={className} data-test="afford">
                {formatNumber(missing)} {coin} more for{' '}
                <strong>{purchaseLabel(cheapest)}</strong>.
            </p>
        );
    }

    return null;
}
