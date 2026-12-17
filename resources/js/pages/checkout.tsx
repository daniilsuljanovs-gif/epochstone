import { Link, useForm, usePage } from '@inertiajs/react';
import { Coins, Lock } from 'lucide-react';
import type { FormEvent } from 'react';
import { CardLogos } from '@/components/card-logos';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Spinner } from '@/components/ui/spinner';
import { formatNumber, profileFieldLabels } from '@/lib/format';
import type { Billing } from '@/types';
import PageHead from '@/components/page-head';

type Item = {
    package_key: string | null;
    title: string;
    coins: number;
    amount: number;
    price_label: string;
    currency: string;
};

/**
 * Payment page (checklist item 9).
 */
export default function Checkout({
    item,
    billing,
    missing,
    statements,
    testMode,
}: {
    item: Item;
    billing: Billing;
    missing: string[];
    statements: string[];
    testMode: boolean;
}) {
    const { site } = usePage().props;
    const form = useForm({
        package: item.package_key,
        amount: item.package_key ? null : item.amount,
        accept_terms: false as boolean,
        accept_delivery: false as boolean,
    });
    const blocked = missing.length > 0;
    const canPay =
        !blocked && form.data.accept_terms && form.data.accept_delivery;
    const errors = form.errors as Record<string, string | undefined>;

    const submit = (e: FormEvent) => {
        e.preventDefault();
        form.post('/checkout');
    };

    return (
        <>
            <PageHead
                title="Checkout"
                description="Review your order, billing details and consents, then pay by card on the secure page of our payment provider."
            />
            <section className="mx-auto max-w-4xl px-4 py-10">
                <h1 className="text-5xl uppercase sm:text-6xl">Checkout</h1>
                {testMode && (
                    <p className="border-brand-500/40 bg-brand-500/10 text-brand-300 mt-3 rounded-md border px-3 py-2 text-sm">
                        Test mode: payments go to a demo page, no card is
                        charged.
                    </p>
                )}

                <div className="mt-6 grid gap-6 md:grid-cols-2">
                    <div
                        className="rounded-md border border-border bg-card p-6"
                        data-test="order-summary"
                    >
                        <h2 className="text-2xl tracking-wide uppercase">
                            Your order
                        </h2>
                        <dl className="mt-4 space-y-2 text-sm">
                            <div className="flex justify-between">
                                <dt className="text-muted-foreground">
                                    Package
                                </dt>
                                <dd>{item.title}</dd>
                            </div>
                            <div className="flex justify-between">
                                <dt className="text-muted-foreground">
                                    You receive
                                </dt>
                                <dd className="flex items-center gap-1">
                                    <Coins className="size-4 text-primary" />
                                    {formatNumber(item.coins)} {site.coin.name}
                                </dd>
                            </div>
                            <div className="flex justify-between">
                                <dt className="text-muted-foreground">
                                    Delivery
                                </dt>
                                <dd>Credited immediately after payment</dd>
                            </div>
                            <div className="flex justify-between border-t border-border pt-3 text-lg font-semibold">
                                <dt>Total</dt>
                                <dd data-test="order-total">
                                    {item.price_label} {item.currency}
                                </dd>
                            </div>
                            <p className="text-xs text-muted-foreground">
                                {site.currency.taxes_note}. One-time payment,
                                not a subscription.
                            </p>
                        </dl>
                        <p className="mt-4 text-xs text-muted-foreground">
                            {site.coin.name} are a virtual in-game currency with
                            no monetary value. They cannot be withdrawn,
                            exchanged or transferred.
                        </p>
                    </div>

                    <div
                        className="rounded-md border border-border bg-card p-6"
                        data-test="billing"
                    >
                        <div className="flex items-center justify-between">
                            <h2 className="text-2xl tracking-wide uppercase">
                                Billing details
                            </h2>
                            <Link
                                href="/account/profile?return=checkout"
                                className="text-sm text-primary underline"
                            >
                                Edit
                            </Link>
                        </div>
                        <address className="mt-4 space-y-1 text-sm text-muted-foreground not-italic">
                            <div className="text-foreground">
                                {billing.name || '—'}
                            </div>
                            <div>{billing.email}</div>
                            <div>{billing.phone || '—'}</div>
                            <div>{billing.address_line || '—'}</div>
                            <div>
                                {billing.postal_code} {billing.city}
                            </div>
                            <div>{billing.country_name || '—'}</div>
                        </address>
                        {blocked && (
                            <div
                                role="alert"
                                className="mt-4 rounded-md border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-300"
                                data-test="profile-incomplete"
                            >
                                Payment is not available until your profile is
                                complete. Missing or invalid:{' '}
                                {missing
                                    .map((f) => profileFieldLabels[f] ?? f)
                                    .join(', ')}
                                .{' '}
                                <Link
                                    href="/account/profile?return=checkout"
                                    className="underline"
                                >
                                    Complete profile
                                </Link>
                            </div>
                        )}
                    </div>
                </div>

                <form
                    onSubmit={submit}
                    className="mt-6 space-y-4 rounded-md border border-border bg-card p-6"
                >
                    <label
                        className="flex items-start gap-3 text-sm"
                        htmlFor="accept_terms"
                    >
                        <Checkbox
                            id="accept_terms"
                            checked={form.data.accept_terms}
                            onCheckedChange={(v) =>
                                form.setData('accept_terms', v === true)
                            }
                            className="mt-0.5"
                        />
                        <span>
                            I agree to the{' '}
                            <a
                                href="/legal/terms"
                                target="_blank"
                                className="underline"
                            >
                                Terms &amp; Conditions
                            </a>{' '}
                            and the{' '}
                            <a
                                href="/legal/refund"
                                target="_blank"
                                className="underline"
                            >
                                Refund &amp; Cancellation Policy
                            </a>
                            .
                        </span>
                    </label>
                    <InputError message={errors.accept_terms} />

                    <label
                        className="flex items-start gap-3 text-sm"
                        htmlFor="accept_delivery"
                    >
                        <Checkbox
                            id="accept_delivery"
                            checked={form.data.accept_delivery}
                            onCheckedChange={(v) =>
                                form.setData('accept_delivery', v === true)
                            }
                            className="mt-0.5"
                        />
                        <span>{statements[1]}</span>
                    </label>
                    <InputError message={errors.accept_delivery} />
                    <InputError message={errors.profile} />
                    <InputError message={errors.amount} />

                    <p className="text-sm text-muted-foreground">
                        The charge will appear on your card statement as{' '}
                        <strong
                            className="text-foreground"
                            data-test="descriptor"
                        >
                            {site.descriptor}
                        </strong>
                        .
                    </p>

                    <div className="flex flex-col gap-4 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex items-center gap-3 text-xs text-muted-foreground">
                            <CardLogos />
                            <span className="flex items-center gap-1">
                                <Lock className="size-3" />
                                You will enter card details on the secure page
                                of our payment provider (3-D Secure). Card data
                                never reaches this site.
                            </span>
                        </div>
                        <Button
                            type="submit"
                            size="lg"
                            disabled={!canPay || form.processing}
                            data-test="pay-button"
                        >
                            {form.processing && <Spinner />}
                            Pay {item.price_label}
                        </Button>
                    </div>
                </form>
            </section>
        </>
    );
}
