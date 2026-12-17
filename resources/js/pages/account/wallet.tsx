import { usePage } from '@inertiajs/react';
import Pagination from '@/components/pagination';
import TransactionsTable from '@/components/transactions-table';
import type { Transaction } from '@/components/transactions-table';
import { fillCopy, formatNumber } from '@/lib/format';
import type { Paginated } from '@/types';
import PageHead from '@/components/page-head';

export default function Wallet({
    balance,
    transactions,
    copy,
}: {
    balance: number;
    transactions: Paginated<Transaction>;
    copy: Record<string, string>;
}) {
    const { site } = usePage().props;

    return (
        <>
            <PageHead
                title={copy.title}
                description={copy.meta_description}
            />
            <p className="mb-4 text-muted-foreground">
                {copy.balance_label}{' '}
                <strong className="text-foreground">
                    {formatNumber(balance)} {site.coin.name}
                </strong>
                . {copy.balance_note}
            </p>
            <p className="mb-4 text-sm text-muted-foreground">
                <strong className="text-foreground">
                    {copy.purchased_label}
                </strong>
                : {fillCopy(copy.purchased_text, { coin: site.coin.name })}{' '}
                <strong className="text-foreground">{copy.earned_label}</strong>
                : {copy.earned_text}{' '}
                <strong className="text-foreground">{copy.spent_label}</strong>
                : {copy.spent_text}
            </p>
            <TransactionsTable rows={transactions.data} />
            <Pagination page={transactions} />
        </>
    );
}

Wallet.layout = { title: 'Balance history' };
