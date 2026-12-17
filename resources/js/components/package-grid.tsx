import { Link, router, usePage } from '@inertiajs/react';
import { BadgeCheck, Ban, Receipt, SlidersHorizontal } from 'lucide-react';
import type { FormEvent } from 'react';
import { useState } from 'react';
import { CoinIcon } from '@/components/site-logo';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { formatNumber } from '@/lib/format';
import type { CustomAmount, Package } from '@/types';

/**
 * Prices block (checklist item 4): every package with price and currency,
 * "taxes included", custom amount with min and max, one-time payments only.
 */
export default function PackageGrid({
    packages,
    customAmount,
}: {
    packages: Package[];
    customAmount: CustomAmount;
}) {
    const { site } = usePage().props;
    const [amount, setAmount] = useState('');
    const [error, setError] = useState('');

    const minUnits = customAmount.min / 100;
    const maxUnits = customAmount.max / 100;
    const value = Number(amount);
    const coins =
        Number.isFinite(value) && value > 0
            ? Math.floor(value * customAmount.coins_per_unit)
            : 0;

    const buyCustom = (e: FormEvent) => {
        e.preventDefault();
        if (!(value >= minUnits && value <= maxUnits)) {
            setError(
                `Enter an amount from ${customAmount.min_label} to ${customAmount.max_label}.`,
            );
            return;
        }
        router.visit(`/checkout?amount=${value.toFixed(2)}`);
    };

    const facts = [
        {
            icon: Receipt,
            title: site.currency.taxes_note,
            text: `Prices are final, in ${site.currency.code}. Nothing is added at checkout.`,
        },
        {
            icon: BadgeCheck,
            title: 'One-time payments',
            text: 'Each purchase is paid once. Never a subscription, nothing renews.',
        },
        {
            icon: SlidersHorizontal,
            title: 'Custom amount',
            text: customAmount.enabled
                ? `Any amount from ${customAmount.min_label} to ${customAmount.max_label}.`
                : 'Choose one of the packages above.',
        },
        {
            icon: Ban,
            title: 'Not gambling',
            text: `No cash value, no random rewards, no withdrawals of ${site.coin.name}.`,
        },
    ];

    return (
        <div className="space-y-8">
            <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
                {packages.map((p) => (
                    <div
                        key={p.key}
                        className="relative flex flex-col bg-edge p-px chamfer-lg"
                        data-test={`package-${p.key}`}
                    >
                        <div className="flex flex-1 flex-col bg-panel p-4 chamfer-lg sm:p-6">
                            <div className="flex min-h-[3.875rem] flex-col-reverse gap-1.5 sm:min-h-7 sm:flex-row sm:items-start sm:justify-between sm:gap-2">
                                <h3 className="text-2xl tracking-wide uppercase">
                                    {p.title}
                                </h3>
                                {p.badge && (
                                    <span className="self-start border border-brand/50 px-2 py-0.5 text-xs font-semibold whitespace-nowrap text-brand sm:mt-0.5">
                                        {p.badge}
                                    </span>
                                )}
                            </div>
                            <p className="mt-4 flex flex-wrap items-end gap-x-2 sm:mt-6">
                                <CoinIcon className="mb-1 size-6 shrink-0 sm:mb-1.5 sm:size-7" />
                                <span className="font-display text-4xl leading-none font-black tabular-nums sm:text-5xl">
                                    {formatNumber(p.coins)}
                                </span>
                                <span className="mb-1 text-dim">
                                    {site.coin.name}
                                </span>
                            </p>
                            <div className="mt-4 border-t border-edge pt-4 sm:mt-6">
                                <p className="text-2xl font-semibold tabular-nums sm:text-3xl">
                                    {p.price_label}
                                </p>
                                <p className="text-sm text-dim">
                                    {site.currency.code},{' '}
                                    {site.currency.taxes_note.toLowerCase()}
                                </p>
                            </div>
                            <Button
                                asChild
                                className="mt-5 h-11 w-full sm:mt-6"
                            >
                                <Link href={`/checkout?package=${p.key}`}>
                                    Buy {p.title}
                                </Link>
                            </Button>
                        </div>
                    </div>
                ))}
            </div>

            {customAmount.enabled && (
                <form
                    onSubmit={buyCustom}
                    className="grid gap-5 border border-edge bg-panel/60 p-6 md:grid-cols-[1fr_auto_auto_auto] md:items-end"
                >
                    <div>
                        <h3 className="text-2xl tracking-wide uppercase">
                            Custom amount
                        </h3>
                        <p className="mt-1 text-dim">
                            From {customAmount.min_label} to{' '}
                            {customAmount.max_label}. {site.currency.symbol}1 ={' '}
                            {customAmount.coins_per_unit} {site.coin.name}.
                        </p>
                    </div>
                    <div className="grid gap-1.5">
                        <label
                            htmlFor="custom-amount"
                            className="text-sm font-medium"
                        >
                            Amount, {site.currency.code}
                        </label>
                        <Input
                            id="custom-amount"
                            type="number"
                            inputMode="decimal"
                            min={minUnits}
                            max={maxUnits}
                            step="0.01"
                            value={amount}
                            onChange={(e) => {
                                setAmount(e.target.value);
                                setError('');
                            }}
                            className="h-11 w-full md:w-40"
                        />
                    </div>
                    <div className="text-dim md:w-44 md:pb-2.5">
                        You get{' '}
                        <strong className="text-ink tabular-nums">
                            {formatNumber(coins)}
                        </strong>{' '}
                        {site.coin.name}
                    </div>
                    <Button type="submit" className="h-11 px-8">
                        Top up
                    </Button>
                    {error && (
                        <p
                            className="text-sm text-red-400 md:col-span-4"
                            role="alert"
                        >
                            {error}
                        </p>
                    )}
                </form>
            )}

            <ul className="grid gap-x-8 gap-y-5 border-y border-edge py-6 sm:grid-cols-2 lg:grid-cols-4">
                {facts.map((fact) => (
                    <li key={fact.title} className="flex gap-3">
                        <fact.icon className="mt-1 size-5 shrink-0 text-brand" />
                        <div>
                            <p className="font-semibold">{fact.title}</p>
                            <p className="text-[0.9375rem] text-dim">
                                {fact.text}
                            </p>
                        </div>
                    </li>
                ))}
            </ul>

            <p className="max-w-3xl text-[0.9375rem] text-dim">
                All prices in {site.currency.code},{' '}
                {site.currency.taxes_note.toLowerCase()}. Every payment is a
                one-time purchase, never a subscription. {site.coin.name} are
                credited right after payment, have no monetary value and cannot
                be withdrawn or transferred. They are spent only on in-game
                items with a known result.
            </p>
        </div>
    );
}
