<?php

namespace App\Models\Game;

use Illuminate\Database\Eloquent\Model;

/**
 * A sync the server did not accept (BRIEF 7.5): reason and the payload as sent.
 *
 * @property int $user_id
 * @property string $reason
 * @property array<string, mixed>|null $payload
 */
class GameRejection extends Model
{
    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['payload' => 'array'];
    }
}
