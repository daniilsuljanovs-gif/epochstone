<?php

namespace App\Models\Game;

use Illuminate\Database\Eloquent\Model;

/**
 * An item the user owns. For upgrades, level is the bought level.
 *
 * @property int $user_id
 * @property string $item_key
 * @property int $level
 */
class GameItem extends Model
{
    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['level' => 'integer'];
    }
}
