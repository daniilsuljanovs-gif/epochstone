import { router } from '@inertiajs/react';
import { useState } from 'react';
import { CardLogos } from '@/components/card-logos';
import { Button } from '@/components/ui/button';
import PageHead from '@/components/page-head';

/**
 * Stand-in for the provider's hosted payment page (demo driver only).
 * There are no card fields: on the live site the customer is redirected to the provider.
 */
export default function DemoPayment({
    order,
    payUrl,
}: {
    order: {
        number: string;
        title: string;
        coins: number;
        amount_label: string;
    };
    payUrl: string;
}) {
    const [busy, setBusy] = useState(false);
    const finish = (outcome: 'success' | 'decline') => {
        setBusy(true);
        router.post(payUrl, { outcome }, { onFinish: () => setBusy(false) });
    };

    return (
        <>
            <PageHead
                title="Demo payment"
                description="Test payment page of the demo payment driver. No real card is charged."
            />
            <section className="mx-auto max-w-lg px-4 py-16">
                <div className="border-brand-500/60 rounded-md border-2 border-dashed bg-card p-8 text-center">
                    <p className="text-brand-400 text-xs font-semibold tracking-widest uppercase">
                        Test mode · demo payment provider
                    </p>
                    <h1 className="mt-3 text-4xl uppercase">
                        Order {order.number}
                    </h1>
                    <p className="mt-2 text-muted-foreground">{order.title}</p>
                    <p className="mt-4 text-4xl font-bold">
                        {order.amount_label}
                    </p>
                    <p className="mt-4 text-sm text-muted-foreground">
                        On the live site this step happens on the payment
                        provider's secure page. No real card is charged here.
                    </p>
                    <div className="mt-6 flex justify-center">
                        <CardLogos />
                    </div>
                    <div className="mt-6 flex flex-col gap-2">
                        <Button
                            size="lg"
                            disabled={busy}
                            onClick={() => finish('success')}
                            data-test="demo-pay"
                        >
                            Simulate successful payment
                        </Button>
                        <Button
                            variant="secondary"
                            disabled={busy}
                            onClick={() => finish('decline')}
                        >
                            Simulate declined payment
                        </Button>
                    </div>
                </div>
            </section>
        </>
    );
}
