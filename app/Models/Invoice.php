<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property string $number
 * @property int $order_id
 * @property int $user_id
 * @property Carbon $issued_at
 * @property array<string, string|null> $seller
 * @property array<string, string|null> $buyer
 * @property list<array{description: string, quantity: int, amount: int}> $lines
 * @property int $amount
 * @property string $currency
 * @property string $payment_reference
 * @property string $descriptor
 */
class Invoice extends Model
{
    protected $guarded = ['id'];

    protected function casts(): array
    {
        return [
            'issued_at' => 'datetime',
            'seller' => 'array',
            'buyer' => 'array',
            'lines' => 'array',
            'amount' => 'integer',
        ];
    }

    /**
     * @return BelongsTo<Order, $this>
     */
    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class);
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function fileName(): string
    {
        return 'invoice-'.$this->number.'.pdf';
    }
}
