<?php

namespace App\Models\Game;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * Permanent game state of one player (BRIEF 7). Only App\Services\Game\EpochService writes it.
 *
 * @property int $user_id
 * @property int $seed
 * @property int $age
 * @property int $max_age
 * @property float $rubble
 * @property float $earned_age
 * @property float $damage_age
 * @property list<int> $workers
 * @property int $tool
 * @property int $echoes
 * @property float $age_time
 * @property float $clock
 * @property int $heart_nodes
 * @property int $node_hits
 * @property array<string, float>|null $abilities_used
 * @property float $lifetime_damage
 * @property float $dps_at_last_sync
 * @property Carbon|null $last_sync_at
 * @property Carbon|null $age_started_at
 * @property string|null $week_key
 * @property int $week_ages
 * @property list<string>|null $week_passed
 * @property string|null $spark_day
 * @property int $sparks_today
 * @property int|null $fastest_age10
 * @property array<string, float>|null $offline_report
 */
class GameState extends Model
{
    protected $guarded = ['id'];

    protected function casts(): array
    {
        return [
            'seed' => 'integer',
            'age' => 'integer',
            'max_age' => 'integer',
            'rubble' => 'float',
            'earned_age' => 'float',
            'damage_age' => 'float',
            'workers' => 'array',
            'tool' => 'integer',
            'echoes' => 'integer',
            'age_time' => 'float',
            'clock' => 'float',
            'heart_nodes' => 'integer',
            'node_hits' => 'integer',
            'abilities_used' => 'array',
            'lifetime_damage' => 'float',
            'dps_at_last_sync' => 'float',
            'last_sync_at' => 'datetime',
            'age_started_at' => 'datetime',
            'week_ages' => 'integer',
            'week_passed' => 'array',
            'sparks_today' => 'integer',
            'fastest_age10' => 'integer',
            'offline_report' => 'array',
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
