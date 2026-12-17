import { Link, usePage } from '@inertiajs/react';
import Pagination from '@/components/pagination';
import { formatDate, formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { Paginated } from '@/types';
import PageHead from '@/components/page-head';

type Order = {
    id: number;
    number: string;
    date: string;
    title: string;
    coins: number;
    amount_label: string;
    status: string;
    payment_reference: string | null;
    invoice: { number: string; url: string } | null;
};

const statusLabel: Record<string, string> = {
    paid: 'Paid',
    pending: 'Not completed',
    failed: 'Declined',
    cancelled: 'Cancelled',
};

export default function Payments({ orders }: { orders: Paginated<Order> }) {
    const { site } = usePage().props;

    return (
        <>
            <PageHead
                title="Payments & invoices"
                description="Your payment history with PDF invoices to download."
            />
            {orders.data.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                    No payments yet.{' '}
                    <Link href="/shop" className="text-primary underline">
                        See prices
                    </Link>
                </p>
            ) : (
                <div className="overflow-x-auto rounded-md border border-border">
                    <table
                        className="w-full text-sm"
                        data-test="payments-table"
                    >
                        <thead className="bg-card text-left text-muted-foreground">
                            <tr>
                                <th className="px-4 py-2 font-medium">
                                    Date (UTC)
                                </th>
                                <th className="px-4 py-2 font-medium">Order</th>
                                <th className="px-4 py-2 font-medium">Item</th>
                                <th className="px-4 py-2 text-right font-medium">
                                    Amount
                                </th>
                                <th className="px-4 py-2 font-medium">
                                    Status
                                </th>
                                <th className="px-4 py-2 font-medium">
                                    Invoice
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            {orders.data.map((o) => (
                                <tr
                                    key={o.id}
                                    className="border-t border-border"
                                >
                                    <td className="px-4 py-2 whitespace-nowrap">
                                        {formatDate(o.date)}
                                    </td>
                                    <td className="px-4 py-2">
                                        {o.number}
                                        {o.payment_reference && (
                                            <span className="block text-xs text-muted-foreground">
                                                {o.payment_reference}
                                            </span>
                                        )}
                                    </td>
                                    <td className="px-4 py-2">
                                        {o.title}
                                        <span className="block text-xs text-muted-foreground">
                                            {formatNumber(o.coins)}{' '}
                                            {site.coin.name}
                                        </span>
                                    </td>
                                    <td className="px-4 py-2 text-right">
                                        {o.amount_label}
                                    </td>
                                    <td
                                        className={cn(
                                            'px-4 py-2',
                                            o.status === 'paid'
                                                ? 'text-emerald-400'
                                                : 'text-muted-foreground',
                                        )}
                                    >
                                        {statusLabel[o.status] ?? o.status}
                                    </td>
                                    <td className="px-4 py-2">
                                        {o.invoice ? (
                                            <a
                                                href={o.invoice.url}
                                                className="text-primary underline"
                                                data-test="invoice-download"
                                            >
                                                {o.invoice.number} (PDF)
                                            </a>
                                        ) : (
                                            <span className="text-muted-foreground">
                                                —
                                            </span>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
            <Pagination page={orders} />
        </>
    );
}

Payments.layout = { title: 'Payments & invoices' };
