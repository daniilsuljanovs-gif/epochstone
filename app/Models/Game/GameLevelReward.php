<?php

namespace App\Models\Game;

use Illuminate\Database\Eloquent\Model;

/**
 * A ship level reward already granted to the user (one row per milestone, never twice).
 *
 * @property int $user_id
 * @property int $level
 * @property array<string, mixed> $reward
 */
class GameLevelReward extends Model
{
    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['level' => 'integer', 'reward' => 'array'];
    }
}
