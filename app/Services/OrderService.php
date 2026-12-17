<?php

namespace App\Services;

use App\Mail\PaymentConfirmationMail;
use App\Mail\PaymentFailedMail;
use App\Models\Order;
use App\Models\User;
use App\Support\Site;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use InvalidArgumentException;

class OrderService
{
    public function __construct(
        private readonly Wallet $wallet,
        private readonly InvoiceService $invoices,
    ) {}

    /**
     * What the customer buys: a fixed package or a custom amount (cents).
     *
     * @return array{package_key: string|null, title: string, coins: int, amount: int}
     */
    public function quote(?string $packageKey, ?int $customAmount): array
    {
        if ($packageKey !== null) {
            $package = Site::package($packageKey);
            if ($package === null) {
                throw new InvalidArgumentException('Unknown package.');
            }

            return [
                'package_key' => $package['key'],
                'title' => $package['title'].' package',
                'coins' => $package['coins'],
                'amount' => $package['price'],
            ];
        }

        $min = (int) Site::get('custom_amount.min');
        $max = (int) Site::get('custom_amount.max');
        if (! Site::get('custom_amount.enabled') || $customAmount === null || $customAmount < $min || $customAmount > $max) {
            throw new InvalidArgumentException('Invalid amount.');
        }

        return [
            'package_key' => null,
            'title' => 'Custom top-up',
            'coins' => Site::coinsForAmount($customAmount),
            'amount' => $customAmount,
        ];
    }

    /**
     * @param  array{package_key: string|null, title: string, coins: int, amount: int}  $quote
     */
    public function create(User $user, array $quote, string $driver): Order
    {
        return Order::create([
            ...$quote,
            'user_id' => $user->id,
            'currency' => Site::currency(),
            'status' => Order::PENDING,
            'driver' => $driver,
            'customer' => $user->billingSnapshot(),
        ]);
    }

    /**
     * Confirm a payment: credit coins, issue the invoice, send the email. Safe to call twice.
     */
    public function markPaid(Order $order, string $reference): Order
    {
        $paidNow = DB::transaction(function () use ($order, $reference) {
            /** @var Order $locked */
            $locked = Order::query()->lockForUpdate()->findOrFail($order->id);
            if (! $locked->isPending()) {
                return false;
            }

            $locked->forceFill([
                'status' => Order::PAID,
                'payment_reference' => $reference,
                'paid_at' => now(),
            ])->save();

            $this->wallet->credit(
                $locked->user,
                $locked->coins,
                'purchase',
                $locked->title.' '.$locked->number(),
                $locked->id,
            );

            $this->invoices->issue($locked);

            return true;
        });

        $order->refresh();

        if ($paidNow && ! $order->user->isClosed()) {
            Mail::to($order->customer['email'])->send(new PaymentConfirmationMail($order));
        }

        return $order;
    }

    public function markFailed(Order $order, string $status = Order::FAILED): Order
    {
        $failedNow = Order::query()->whereKey($order->id)->where('status', Order::PENDING)->update([
            'status' => $status,
            'failed_at' => now(),
        ]) > 0;

        $order->refresh();

        // Tell the customer the payment did not go through (once; not for a cancelled checkout).
        if ($failedNow && $status === Order::FAILED && ! $order->user->isClosed()) {
            Mail::to($order->customer['email'])->send(new PaymentFailedMail($order));
        }

        return $order;
    }
}
