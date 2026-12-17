<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * A record of what the user agreed to, when, from which IP and to which document versions.
 *
 * @property int $id
 * @property int $user_id
 * @property int|null $order_id
 * @property string $type
 * @property array<string, string> $documents
 * @property list<string> $statements
 * @property string $ip
 * @property string|null $user_agent
 * @property Carbon $accepted_at
 */
class Consent extends Model
{
    public const REGISTRATION = 'registration';

    public const PURCHASE = 'purchase';

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return [
            'documents' => 'array',
            'statements' => 'array',
            'accepted_at' => 'datetime',
        ];
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
