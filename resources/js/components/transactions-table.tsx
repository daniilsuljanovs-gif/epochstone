import { formatDate, formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';

export type Transaction = {
    id: number;
    date: string;
    amount: number;
    balance_after: number;
    type: string;
    /** purchased (paid top-up), earned (play rewards) or spent (hangar, closure). */
    source: 'purchased' | 'earned' | 'spent';
    description: string;
};

const SOURCES: Record<
    Transaction['source'],
    { label: string; className: string }
> = {
    purchased: {
        label: 'Purchased',
        className: 'bg-sky-500/15 text-sky-300',
    },
    earned: {
        label: 'Earned in play',
        className: 'bg-emerald-500/15 text-emerald-300',
    },
    spent: { label: 'Spent', className: 'bg-slate-500/20 text-slate-300' },
};

export default function TransactionsTable({ rows }: { rows: Transaction[] }) {
    if (rows.length === 0) {
        return (
            <p className="text-sm text-muted-foreground">
                No balance changes yet.
            </p>
        );
    }

    return (
        <div className="overflow-x-auto rounded-md border border-border">
            <table className="w-full text-sm">
                <thead className="bg-card text-left text-muted-foreground">
                    <tr>
                        <th className="px-4 py-2 font-medium">Date (UTC)</th>
                        <th className="px-4 py-2 font-medium">Description</th>
                        <th className="px-4 py-2 font-medium">Source</th>
                        <th className="px-4 py-2 text-right font-medium">
                            Change
                        </th>
                        <th className="px-4 py-2 text-right font-medium">
                            Balance
                        </th>
                    </tr>
                </thead>
                <tbody>
                    {rows.map((t) => (
                        <tr key={t.id} className="border-t border-border">
                            <td className="px-4 py-2 whitespace-nowrap">
                                {formatDate(t.date)}
                            </td>
                            <td className="px-4 py-2">{t.description}</td>
                            <td className="px-4 py-2 whitespace-nowrap">
                                <span
                                    className={cn(
                                        'rounded px-1.5 py-0.5 text-xs font-medium',
                                        SOURCES[t.source]?.className,
                                    )}
                                    data-test={`source-${t.source}`}
                                >
                                    {SOURCES[t.source]?.label ?? t.source}
                                </span>
                            </td>
                            <td
                                className={cn(
                                    'px-4 py-2 text-right font-medium',
                                    t.amount > 0
                                        ? 'text-emerald-400'
                                        : 'text-red-400',
                                )}
                            >
                                {t.amount > 0 ? '+' : ''}
                                {formatNumber(t.amount)}
                            </td>
                            <td className="px-4 py-2 text-right">
                                {formatNumber(t.balance_after)}
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}
