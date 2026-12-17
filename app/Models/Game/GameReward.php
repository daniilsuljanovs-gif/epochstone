<?php

namespace App\Models\Game;

use Illuminate\Database\Eloquent\Model;

/**
 * A reward already granted to the user: mission, career step, achievement rank, season step or
 * honours skin. The key is unique per user, so a reward is never granted twice.
 *
 * @property int $user_id
 * @property string $key
 * @property string $kind
 * @property array<string, mixed> $reward
 */
class GameReward extends Model
{
    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['reward' => 'array'];
    }
}
