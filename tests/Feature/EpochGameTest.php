<?php

use App\Models\Game\GameCounter;
use App\Models\Game\GameRejection;
use App\Models\Game\GameReward;
use App\Models\Game\GameState;
use App\Models\User;
use App\Models\WalletTransaction;
use App\Services\Game\Economy;
use App\Services\Game\EpochService;
use App\Services\Game\GameProgress;
use App\Services\Game\WorldContent;
use App\Services\Wallet;

/**
 * Epochstone server (BRIEF 7): state, checked sync, age break, offline work, time scale, board, Workshop.
 */
function syncPayload(array $override = []): array
{
    return array_merge([
        'elapsed' => 20, 'clicks' => 0, 'auto_hits' => 0, 'damage' => 0, 'crust_damage' => 0,
        'workers' => [0, 0, 0, 0, 0], 'tool' => 0, 'fault_lines' => 0, 'geodes' => 0, 'heart_nodes' => 0,
        'echo_sparks' => 0, 'abilities' => [], 'flasks' => 0, 'milestones' => 0, 'node_hits' => 0, 'era_break' => false,
    ], $override);
}

function startGame(User $user): GameState
{
    test()->actingAs($user)->getJson('/api/game/state')->assertOk();

    return GameState::query()->where('user_id', $user->id)->firstOrFail();
}

it('creates the state of a new player at age 1', function () {
    $user = User::factory()->create();

    $this->actingAs($user)->getJson('/api/game/state')
        ->assertOk()
        ->assertJsonPath('snapshot.age', 1)
        ->assertJsonPath('snapshot.workers', [0, 0, 0, 0, 0])
        ->assertJsonPath('sync_interval', 20)
        ->assertJsonCount(20, 'relics')
        ->assertJsonCount(3, 'rivals');
});

it('accepts an honest sync and stores Rubble, workers and damage', function () {
    $user = User::factory()->create();
    startGame($user);
    $this->travel(20)->seconds();

    // 100 strikes of 1 damage at tool level 0, then one first worker for 10 Rubble
    $this->actingAs($user)->postJson('/api/game/sync', syncPayload(['clicks' => 100, 'damage' => 100, 'crust_damage' => 100, 'workers' => [1, 0, 0, 0, 0]]))
        ->assertOk()
        ->assertJsonPath('ok', true)
        ->assertJsonPath('state.snapshot.workers', [1, 0, 0, 0, 0]);

    $row = GameState::query()->where('user_id', $user->id)->first();
    expect($row->rubble)->toEqualWithDelta(90, 1e-9)
        ->and($row->damage_age)->toEqualWithDelta(100, 1e-9)
        ->and($row->dps_at_last_sync)->toEqualWithDelta(0.5, 1e-9)
        ->and((int) GameCounter::query()->where(['user_id' => $user->id, 'bucket' => 'life', 'metric' => 'strikes'])->value('value'))->toBe(100);
});

it('rejects a forged sync with 100 strikes per second and keeps the server state', function () {
    $user = User::factory()->create();
    startGame($user);
    $this->travel(20)->seconds();

    $this->actingAs($user)->postJson('/api/game/sync', syncPayload(['clicks' => 2000, 'damage' => 2000, 'crust_damage' => 2000, 'workers' => [5, 0, 0, 0, 0]]))
        ->assertOk()
        ->assertJsonPath('ok', false)
        ->assertJsonPath('reason', 'clicks')
        ->assertJsonPath('state.snapshot.workers', [0, 0, 0, 0, 0]);

    expect(GameRejection::query()->where(['user_id' => $user->id, 'reason' => 'clicks'])->count())->toBe(1)
        ->and(GameState::query()->where('user_id', $user->id)->value('damage_age'))->toEqual(0.0);
});

it('rejects damage above the formula bound, purchases above the balance and time that has not passed', function (array $payload, string $reason, int $wait) {
    $user = User::factory()->create();
    startGame($user);
    $this->travel($wait)->seconds();

    $this->actingAs($user)->postJson('/api/game/sync', syncPayload($payload))
        ->assertOk()
        ->assertJsonPath('ok', false)
        ->assertJsonPath('reason', $reason);
})->with([
    'damage' => [['clicks' => 10, 'damage' => 1e9, 'crust_damage' => 1e9], 'damage', 20],
    'purchases' => [['clicks' => 10, 'damage' => 10, 'crust_damage' => 10, 'workers' => [50, 0, 0, 0, 0]], 'purchases', 20],
    'elapsed' => [['elapsed' => 600, 'clicks' => 10, 'damage' => 10, 'crust_damage' => 10], 'elapsed', 20],
    'ability not owned' => [['abilities' => ['rockfall']], 'ability', 20],
]);

it('breaks the age only when the Crust is broken and enough time has passed, then pays Echoes and Flint', function () {
    $user = User::factory()->create();
    $row = startGame($user);
    $crust = Economy::crust(1);
    $row->update(['damage_age' => $crust, 'earned_age' => $crust, 'rubble' => 500, 'workers' => [12, 0, 0, 0, 0], 'tool' => 7]);
    $this->travel(20)->seconds();

    $this->actingAs($user)->postJson('/api/game/sync', syncPayload(['era_break' => true]))
        ->assertJsonPath('ok', false)
        ->assertJsonPath('reason', 'break_time');

    $row->refresh()->update(['age_time' => Economy::minBreakSeconds(1)]);
    $this->travel(20)->seconds();
    $response = $this->actingAs($user)->postJson('/api/game/sync', syncPayload(['era_break' => true]))
        ->assertJsonPath('ok', true)
        ->assertJsonPath('break.age', 1)
        ->assertJsonPath('break.echoes_gained', 2)
        ->assertJsonPath('break.flint', 11)
        ->assertJsonPath('break.next_age.name', 'Age of Flint')
        ->assertJsonPath('state.snapshot.age', 2)
        ->assertJsonPath('state.snapshot.workers', [0, 0, 0, 0, 0])
        ->assertJsonPath('state.snapshot.tool', 0)
        ->assertJsonPath('state.snapshot.echoes', 2);

    expect($response->json('state.snapshot.rubble'))->toEqual(0)
        ->and($response->json('state.relics.0.unlocked'))->toBeTrue()
        ->and(WalletTransaction::query()->where(['user_id' => $user->id, 'type' => 'age_reward'])->sum('amount'))->toEqual(11)
        // the same age never pays twice
        ->and(app(GameProgress::class)->grantAge($user->fresh(), 1, 11)['coins'])->toBe(0);
});

it('does not break an age whose Crust still stands', function () {
    $user = User::factory()->create();
    $row = startGame($user);
    $row->update(['age_time' => 1000, 'damage_age' => 10]);
    $this->travel(20)->seconds();

    $this->actingAs($user)->postJson('/api/game/sync', syncPayload(['era_break' => true]))
        ->assertJsonPath('ok', false)
        ->assertJsonPath('reason', 'break_crust');
});

it('counts offline work on the server from the DPS of the last sync, capped at 2 hours and 50%', function () {
    $user = User::factory()->create();
    $row = startGame($user);
    $row->update(['dps_at_last_sync' => 100, 'last_sync_at' => now()->subHours(3)]);

    $this->actingAs($user)->getJson('/api/game/state')
        ->assertOk()
        ->assertJsonPath('offline.seconds', 7200)
        ->assertJsonPath('offline.cap_seconds', 7200);

    expect($row->refresh()->rubble)->toEqualWithDelta(360000, 1e-6)
        ->and((int) GameCounter::query()->where(['user_id' => $user->id, 'bucket' => 'life', 'metric' => 'offline_collected'])->value('value'))->toBe(1);
});

it('honours ?timescale only in local and testing', function () {
    $user = User::factory()->create();
    startGame($user);
    $this->travel(20)->seconds();

    $this->actingAs($user)->postJson('/api/game/sync', syncPayload(['elapsed' => 4000, 'timescale' => 200]))
        ->assertJsonPath('ok', true)
        ->assertJsonPath('state.timescale', 200);

    // production: the service ignores the time scale (called directly: CSRF is on outside testing)
    app()->detectEnvironment(fn () => 'production');
    $this->travel(20)->seconds();
    $epoch = app(EpochService::class);
    $result = $epoch->sync($user->fresh(), syncPayload(['elapsed' => 4000, 'timescale' => 200]));
    expect($epoch->timescale(200))->toBe(1.0)
        ->and($result['ok'])->toBeFalse()
        ->and($result['reason'])->toBe('elapsed')
        ->and($result['state']['timescale'])->toBe(1.0)
        ->and($result['state']['debug'])->toBeFalse();
    app()->detectEnvironment(fn () => 'testing');
});

it('shows a full board to guests: the three guilds this week and the ladder all time', function () {
    $week = $this->getJson('/api/game/leaderboard?period=week')->assertOk()->json('rows');
    $all = $this->getJson('/api/game/leaderboard?period=all')->assertOk()->json('rows');

    expect($week)->toHaveCount(3)
        ->and(collect($week)->pluck('key')->sort()->values()->all())->toBe(['ninefold', 'quiethammer', 'redhand'])
        ->and($all)->toHaveCount(10)
        ->and($all[0]['label'])->toBe('Deep 27')
        ->and(collect($all)->pluck('is_rival')->unique()->all())->toBe([true]);
});

it('puts a player on the all time board by depth', function () {
    $user = User::factory()->create();
    startGame($user)->update(['age' => 13, 'damage_age' => Economy::crust(13) / 2, 'echoes' => 190]);

    $rows = $this->actingAs($user)->getJson('/api/game/leaderboard?period=all')->json('rows');
    $you = collect($rows)->firstWhere('is_you', true);

    expect($you['label'])->toBe('Age 13')
        ->and($you['crack'])->toEqual(0.5)
        ->and($you['place'])->toBe(7);
});

it('sells Workshop items for Flint, never award marks, and changes the formulas', function () {
    $user = User::factory()->create();
    startGame($user);
    app(Wallet::class)->credit($user, 2000, 'purchase', 'Test top-up');

    $this->actingAs($user)->postJson('/api/game/purchase', ['item' => 'grip'])
        ->assertOk()
        ->assertJsonPath('snapshot.mods.grip', 1)
        ->assertJsonPath('balance', 1850);

    $this->actingAs($user)->postJson('/api/game/purchase', ['item' => 'gold_heart_seam'])->assertUnprocessable();

    foreach (range(1, 3) as $i) {
        $this->actingAs($user)->postJson('/api/game/purchase', ['item' => 'time_flask'])->assertOk();
    }
    $this->actingAs($user)->postJson('/api/game/purchase', ['item' => 'time_flask'])->assertUnprocessable();
    expect($this->actingAs($user)->getJson('/api/game/state')->json('snapshot.flasks'))->toBe(3);
});

it('changes perks only between ages', function () {
    $user = User::factory()->create();
    $row = startGame($user);
    app(Wallet::class)->credit($user, 2000, 'purchase', 'Test top-up');
    $this->actingAs($user)->postJson('/api/game/purchase', ['item' => 'sharp_start'])->assertOk();

    $this->actingAs($user)->postJson('/api/game/equip', ['slot' => 'perk', 'item' => 'sharp_start'])
        ->assertOk()->assertJsonPath('snapshot.mods.perk', 'sharp_start');

    $row->update(['age_time' => 120, 'damage_age' => 5]);
    $this->actingAs($user)->postJson('/api/game/purchase', ['item' => 'echo_chamber'])->assertOk();
    $this->actingAs($user)->postJson('/api/game/equip', ['slot' => 'perk', 'item' => 'echo_chamber'])->assertUnprocessable();
});

it('grants achievement ranks and Guild Rank rewards from checked syncs', function () {
    $user = User::factory()->create();
    startGame($user);
    $this->travel(70)->seconds();

    // 1 000 strikes in 70 s: Ten Thousand Strikes, Bronze (25 Flint, inside the daily limit)
    $this->actingAs($user)->postJson('/api/game/sync', syncPayload(['elapsed' => 70, 'clicks' => 1000, 'damage' => 1000, 'crust_damage' => 1000]))
        ->assertJsonPath('ok', true);

    expect(WalletTransaction::query()->where(['user_id' => $user->id, 'type' => 'achievement_reward'])->sum('amount'))->toEqual(25);

    // Guild Rank 5 needs 10^4.5 damage in total
    GameState::query()->where('user_id', $user->id)->update(['lifetime_damage' => 40000]);
    $state = $this->actingAs($user)->getJson('/api/game/state')->json();
    expect($state['rank']['rank'])->toBe(5)
        ->and($state['rank']['milestones'][0]['claimed'])->toBeTrue();
});

it('completes a daily mission from checked stats once, with Flint and Season XP', function () {
    $user = User::factory()->create();
    startGame($user);
    $progress = app(GameProgress::class);
    $mission = app(WorldContent::class)->dailyMissions()[0];
    $before = $progress->seasonPoints($user);

    $progress->recordRun($user, [$mission['metric'] => (int) $mission['target'] - 1]);
    expect(WalletTransaction::query()->where(['user_id' => $user->id, 'type' => GameProgress::MISSION_REWARD])->count())->toBe(0);

    $progress->recordRun($user, [$mission['metric'] => 1]);
    $progress->recordRun($user, [$mission['metric'] => 5]);

    // Other missions of the day may share the metric, so look at this mission's reward only.
    $rewards = GameReward::query()->where('user_id', $user->id)->where('kind', 'mission')->where('key', 'like', 'mission:%:'.$mission['key'])->get();
    expect($rewards)->toHaveCount(1)
        ->and((int) $rewards->first()->reward['coins'])->toEqual($mission['reward']['coins'])
        ->and($progress->seasonPoints($user) - $before)->toBeGreaterThanOrEqual($mission['reward']['season_points'])
        ->and($progress->missionProgress($user, 'daily', $mission)['done'])->toBeTrue();
});

it('caps earned Flint at 200 a day for age breaks, missions and achievements', function () {
    $user = User::factory()->create();
    startGame($user);
    $progress = app(GameProgress::class);
    $total = 0;
    foreach (range(1, 13) as $n) {
        $total += $progress->grantAge($user, $n, Economy::flintForAge($n))['coins'];
    }

    expect($total)->toBe(200)->and($progress->earnedToday($user))->toBe(200);
});
