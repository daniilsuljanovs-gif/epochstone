<?php

namespace App\Models\Game;

use Illuminate\Database\Eloquent\Model;

/**
 * Score of an AI rival in one run of a player.
 *
 * @property int $game_run_id
 * @property string $bot_key
 * @property int $score
 */
class GameBotResult extends Model
{
    protected $guarded = ['id'];
}
