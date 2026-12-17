import { Link, usePage } from '@inertiajs/react';
import { Coins } from 'lucide-react';
import TransactionsTable from '@/components/transactions-table';
import type { Transaction } from '@/components/transactions-table';
import { Button } from '@/components/ui/button';
import { formatNumber, profileFieldLabels } from '@/lib/format';
import PageHead from '@/components/page-head';

export default function AccountIndex({
    balance,
    missing,
    recent,
    orders_count,
}: {
    balance: number;
    missing: string[];
    recent: Transaction[];
    orders_count: number;
}) {
    const { site, auth } = usePage().props;

    return (
        <>
            <PageHead
                title="My account"
                description="Your account overview: in-game balance, profile status and recent payments."
            />
            <div className="space-y-6">
                <p className="text-muted-foreground">
                    Welcome, {auth.user?.first_name ?? auth.user?.name}.
                </p>

                {missing.length > 0 && (
                    <div
                        role="alert"
                        className="border-brand-500/40 bg-brand-500/10 text-brand-200 rounded-md border p-4 text-sm"
                    >
                        Complete your profile to be able to pay. Missing or
                        invalid:{' '}
                        {missing
                            .map((f) => profileFieldLabels[f] ?? f)
                            .join(', ')}
                        .{' '}
                        <Link href="/account/profile" className="underline">
                            Edit profile
                        </Link>
                    </div>
                )}

                <div className="grid gap-4 sm:grid-cols-2">
                    <div className="rounded-md border border-border bg-card p-6">
                        <p className="text-sm text-muted-foreground">Balance</p>
                        <p
                            className="mt-1 flex items-center gap-2 text-3xl font-bold"
                            data-test="account-balance"
                        >
                            <Coins className="size-7 text-primary" />
                            {formatNumber(balance)}{' '}
                            <span className="text-base font-normal text-muted-foreground">
                                {site.coin.name}
                            </span>
                        </p>
                        <Button asChild className="mt-4">
                            <Link href="/shop">Top up</Link>
                        </Button>
                    </div>
                    <div className="rounded-md border border-border bg-card p-6">
                        <p className="text-sm text-muted-foreground">
                            Paid orders
                        </p>
                        <p className="mt-1 text-3xl font-bold">
                            {orders_count}
                        </p>
                        <Button asChild variant="secondary" className="mt-4">
                            <Link href="/account/payments">
                                Payments &amp; invoices
                            </Link>
                        </Button>
                    </div>
                </div>

                <div>
                    <h2 className="mb-3 text-2xl tracking-wide uppercase">
                        Recent balance changes
                    </h2>
                    <TransactionsTable rows={recent} />
                </div>
            </div>
        </>
    );
}

AccountIndex.layout = { title: 'Overview' };
