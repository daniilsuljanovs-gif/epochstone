import { formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { Entry } from './types';

/** Best scores: one line per call sign, you and the rivals on one board. */
export default function Leaderboard({
    entries,
    title = 'Leaderboard',
    className,
}: {
    entries: Entry[];
    title?: string;
    className?: string;
}) {
    return (
        <section
            className={cn('rounded-xl border bg-card p-4', className)}
            data-test="leaderboard"
        >
            <h2 className="text-lg font-semibold">{title}</h2>
            <p className="mt-1 text-xs text-muted-foreground">
                Best score per call sign.
            </p>
            {entries.length === 0 ? (
                <p className="mt-4 text-sm text-muted-foreground">
                    No ranked runs yet. Finish a full run to appear here.
                </p>
            ) : (
                <ol className="mt-3 space-y-1">
                    {entries.map((entry, i) => (
                        <li
                            key={`${entry.name}-${entry.is_bot ? 'ai' : 'p'}-${i}`}
                            className={cn(
                                'flex items-center gap-2 rounded-md px-2 py-1.5 text-sm',
                                entry.is_you
                                    ? 'bg-amber-500/15 font-semibold'
                                    : i % 2 === 0 && 'bg-muted/50',
                            )}
                            data-test={
                                entry.is_you ? 'leaderboard-you' : undefined
                            }
                        >
                            <span className="w-6 text-muted-foreground tabular-nums">
                                {i + 1}
                            </span>
                            <span className="truncate">{entry.name}</span>
                            {entry.title && (
                                <span
                                    className="truncate text-xs text-amber-600 dark:text-amber-300"
                                    data-test="leaderboard-title"
                                >
                                    {entry.title}
                                </span>
                            )}
                            {entry.is_you && (
                                <span className="rounded bg-amber-500 px-1.5 text-[10px] font-medium text-black">
                                    You
                                </span>
                            )}
                            <span className="ml-auto tabular-nums">
                                {formatNumber(entry.score)}
                            </span>
                        </li>
                    ))}
                </ol>
            )}
        </section>
    );
}
