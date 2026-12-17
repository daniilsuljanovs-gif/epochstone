import { Link, usePage } from '@inertiajs/react';
import { CheckCircle2, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { formatNumber } from '@/lib/format';
import PageHead from '@/components/page-head';

type Order = {
    number: string;
    status: string;
    title: string;
    coins: number;
    amount_label: string;
    payment_reference: string | null;
    invoice: { number: string; url: string } | null;
};

export default function PaymentResult({
    order,
    balance,
}: {
    order: Order;
    balance: number;
}) {
    const { site } = usePage().props;
    const paid = order.status === 'paid';

    return (
        <>
            <PageHead
                title={paid ? 'Payment successful' : 'Payment not completed'}
                description="Result of your payment and your updated in-game balance."
            />
            <section className="mx-auto max-w-lg px-4 py-16 text-center">
                {paid ? (
                    <CheckCircle2 className="mx-auto size-14 text-emerald-400" />
                ) : (
                    <XCircle className="mx-auto size-14 text-red-400" />
                )}
                <h1
                    className="mt-4 text-5xl uppercase"
                    data-test="payment-status"
                >
                    {paid ? 'Payment successful' : 'Payment not completed'}
                </h1>
                {paid ? (
                    <div className="mt-4 space-y-2 text-muted-foreground">
                        <p>
                            {formatNumber(order.coins)} {site.coin.name} have
                            been credited. Your balance:{' '}
                            <strong className="text-foreground">
                                {formatNumber(balance)}
                            </strong>
                            .
                        </p>
                        <p>
                            Order {order.number} · {order.amount_label} ·
                            payment {order.payment_reference}
                        </p>
                        {order.invoice && (
                            <p>
                                Invoice {order.invoice.number}:{' '}
                                <a
                                    href={order.invoice.url}
                                    className="text-primary underline"
                                    data-test="invoice-link"
                                >
                                    download PDF
                                </a>
                                . We also sent it to your email.
                            </p>
                        )}
                    </div>
                ) : (
                    <p className="mt-4 text-muted-foreground">
                        The payment for order {order.number} was not completed
                        and nothing was charged. You can try again.
                    </p>
                )}
                <div className="mt-8 flex justify-center gap-3">
                    <Button asChild>
                        <Link href="/account/payments">My payments</Link>
                    </Button>
                    <Button asChild variant="secondary">
                        <Link href="/shop">Back to prices</Link>
                    </Button>
                </div>
            </section>
        </>
    );
}
