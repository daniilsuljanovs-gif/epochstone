<?php

namespace App\Models\Game;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $user_id
 * @property Carbon $started_at
 * @property Carbon|null $finished_at
 * @property int $score
 * @property int $wave
 * @property int $kills
 * @property int $crystals
 * @property int $earned
 * @property int $duration
 * @property int $lives_used
 * @property string $weapon
 * @property array<string, int>|null $stats checked per-run stats (task 07)
 * @property bool $counted the stats went into missions, achievements and lifetime stats
 */
class GameRun extends Model
{
    protected $guarded = ['id'];

    protected function casts(): array
    {
        return [
            'started_at' => 'datetime',
            'finished_at' => 'datetime',
            'score' => 'integer',
            'wave' => 'integer',
            'kills' => 'integer',
            'crystals' => 'integer',
            'earned' => 'integer',
            'duration' => 'integer',
            'lives_used' => 'integer',
            'stats' => 'array',
            'counted' => 'boolean',
        ];
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * @return HasMany<GameBotResult, $this>
     */
    public function botResults(): HasMany
    {
        return $this->hasMany(GameBotResult::class);
    }
}
