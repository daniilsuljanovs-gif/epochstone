<?php

namespace App\Models\Game;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property int $user_id
 * @property string $weapon unused by Epochstone (template column)
 * @property string $skin equipped Breaker's Mark
 * @property string|null $perk the one active perk (changed between ages)
 * @property string|null $frame profile frame from the season track
 * @property string|null $title key of the selected title
 * @property string|null $trail unused by Epochstone (template column)
 * @property int $extra_lives Time Flasks held (BRIEF 6.5)
 * @property int $best_score unused by Epochstone (template column)
 */
class GameProfile extends Model
{
    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['extra_lives' => 'integer', 'best_score' => 'integer'];
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
