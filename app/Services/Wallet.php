<?php

namespace App\Services;

use App\Models\User;
use App\Models\WalletTransaction;
use Illuminate\Support\Facades\DB;
use InvalidArgumentException;
use RuntimeException;

/**
 * The only place where a user's balance changes. Every change is one row in wallet_transactions
 * with its source: purchased (paid order), earned (play rewards) or spent (debits).
 * Only purchased rows belong to orders and invoices.
 */
class Wallet
{
    /**
     * Credit coins bought with a payment (source "purchased").
     *
     * @param  array<string, mixed>  $meta
     */
    public function credit(User $user, int $amount, string $type, string $description, ?int $orderId = null, array $meta = []): WalletTransaction
    {
        if ($amount <= 0) {
            throw new InvalidArgumentException('Credit amount must be positive.');
        }

        return $this->apply($user, $amount, $type, WalletTransaction::PURCHASED, $description, $orderId, $meta);
    }

    /**
     * Credit coins earned in play (source "earned"): run rewards and ship level rewards.
     * Never linked to an order, never on an invoice.
     *
     * @param  array<string, mixed>  $meta
     */
    public function earn(User $user, int $amount, string $type, string $description, array $meta = []): WalletTransaction
    {
        if ($amount <= 0) {
            throw new InvalidArgumentException('Earned amount must be positive.');
        }

        return $this->apply($user, $amount, $type, WalletTransaction::EARNED, $description, null, $meta);
    }

    /**
     * Spend coins on an item with a known result. Throws if the balance is too low.
     *
     * @param  array<string, mixed>  $meta
     */
    public function debit(User $user, int $amount, string $type, string $description, array $meta = []): WalletTransaction
    {
        if ($amount <= 0) {
            throw new InvalidArgumentException('Debit amount must be positive.');
        }

        return $this->apply($user, -$amount, $type, WalletTransaction::SPENT, $description, null, $meta);
    }

    /**
     * @param  array<string, mixed>  $meta
     */
    private function apply(User $user, int $delta, string $type, string $source, string $description, ?int $orderId, array $meta): WalletTransaction
    {
        return DB::transaction(function () use ($user, $delta, $type, $source, $description, $orderId, $meta) {
            /** @var User $locked */
            $locked = User::query()->lockForUpdate()->findOrFail($user->id);
            $newBalance = $locked->balance + $delta;

            if ($newBalance < 0) {
                throw new RuntimeException('Not enough balance.');
            }

            $locked->forceFill(['balance' => $newBalance])->save();
            $user->balance = $newBalance;

            return WalletTransaction::create([
                'user_id' => $locked->id,
                'amount' => $delta,
                'balance_after' => $newBalance,
                'type' => $type,
                'source' => $source,
                'description' => $description,
                'order_id' => $orderId,
                'meta' => $meta ?: null,
            ]);
        });
    }
}
