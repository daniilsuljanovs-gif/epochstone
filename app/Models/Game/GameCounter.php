<?php

namespace App\Models\Game;

use Illuminate\Database\Eloquent\Model;

/**
 * A server-side counter of a player: lifetime stats (bucket "life"), mission progress of a
 * UTC day or ISO week, season points.
 *
 * @property int $user_id
 * @property string $bucket
 * @property string $metric
 * @property int $value
 */
class GameCounter extends Model
{
    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['value' => 'integer'];
    }
}
