<?php

namespace App\Services\Game;

use App\Models\Game\GameProfile;
use App\Models\Game\GameRejection;
use App\Models\Game\GameState;
use App\Models\User;
use App\Support\Site;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;

/**
 * Epochstone game state on the server (BRIEF 7). The client plays locally and sends what it did
 * with POST /api/game/sync; the server bounds every number by the formulas of economy.json,
 * stores the state, breaks ages, credits Echoes and Flint, counts missions and achievements and
 * computes offline work. A sync that does not fit is logged in game_rejections and the client
 * gets the server state back (no error on screen).
 */
class EpochService
{
    public function __construct(
        private readonly GameService $game,
        private readonly GameProgress $progress,
    ) {}

    // ------------------------------------------------------------------ state

    public function stateRow(User $user): GameState
    {
        $row = GameState::query()->firstOrCreate(['user_id' => $user->id], [
            'seed' => crc32('epochstone:'.$user->id.':'.$user->created_at?->timestamp),
            'workers' => Economy::headStartWorkers((int) ($this->game->mods($user)['head_start'] ?? 0)),
            'last_sync_at' => now(),
            'age_started_at' => now(),
        ]);

        // a new row: read the column defaults (age 1, zeros) back from the database
        return $row->wasRecentlyCreated ? $row->refresh() : $row;
    }

    /** Time scale for the test bot: only in APP_ENV local or testing, never in production. */
    public function timescale(mixed $requested): float
    {
        if (! app()->environment(['local', 'testing'])) {
            return 1.0;
        }

        return max(1.0, min((float) Economy::get('sync.max_timescale'), (float) ($requested ?: 1)));
    }

    /**
     * Full state for the game (page props and every API answer). Collects offline work first.
     *
     * @return array<string, mixed>
     */
    public function state(User $user, mixed $timescale = 1, bool $collectOffline = true): array
    {
        $row = $this->stateRow($user);
        if ($collectOffline) {
            $row = $this->collectOffline($user, $row);
        }
        $report = $row->offline_report;
        if ($report !== null) {
            $row->update(['offline_report' => null]);
        }

        return [
            'snapshot' => $this->snapshot($user, $row),
            ...$this->game->workshop($user, $row->lifetime_damage),
            'relics' => $this->relics($row),
            'rivals' => $this->rivalFaces($row),
            'offline' => $report,
            'fastest_age10' => $row->fastest_age10,
            'sync_interval' => (int) Economy::get('sync.interval_seconds'),
            'timescale' => $this->timescale($timescale),
            'debug' => (bool) app()->environment(['local', 'testing']),
            'min_break_seconds' => Economy::minBreakSeconds($row->age),
        ];
    }

    /**
     * The engine snapshot (resources/js/game/epochstone/engine.ts Snapshot).
     *
     * @return array<string, mixed>
     */
    public function snapshot(User $user, GameState $row): array
    {
        $mods = $this->game->mods($user);
        $this->rollSparkDay($row);

        return [
            'seed' => $row->seed,
            'age' => $row->age,
            'rubble' => $row->rubble,
            'earned_age' => $row->earned_age,
            'damage_age' => $row->damage_age,
            'workers' => array_map('intval', $row->workers),
            'tool' => $row->tool,
            'echoes' => $row->echoes,
            'age_time' => $row->age_time,
            'clock' => $row->clock,
            'heart_nodes' => $row->heart_nodes,
            'node_hits' => $row->node_hits,
            'lifetime_damage' => $row->lifetime_damage,
            'abilities_used' => (object) ($row->abilities_used ?? []),
            'abilities_owned' => $this->game->abilities($user),
            'flasks' => $this->game->profile($user)->extra_lives,
            'sparks_left' => max(0, (int) Economy::get('events.echo_spark.per_day') - $row->sparks_today),
            'max_age' => $row->max_age,
            'mods' => $mods,
        ];
    }

    private function rollSparkDay(GameState $row): void
    {
        $today = now('UTC')->format('Y-m-d');
        if ($row->spark_day !== $today) {
            $row->spark_day = $today;
            $row->sparks_today = 0;
        }
    }

    /**
     * Offline work (BRIEF 3.6): DPS at the last sync * min(time away, limit) * efficiency.
     * It never breaks the age by itself: at most one Crust of damage.
     */
    public function collectOffline(User $user, GameState $row): GameState
    {
        $away = $row->last_sync_at ? (float) $row->last_sync_at->diffInSeconds(now(), true) : 0.0;
        if ($away < (float) Economy::get('offline.min_seconds') || $row->dps_at_last_sync <= 0) {
            return $row;
        }

        return DB::transaction(function () use ($user, $row) {
            $row = GameState::query()->lockForUpdate()->findOrFail($row->id);
            $away = (float) $row->last_sync_at->diffInSeconds(now(), true);
            if ($away < (float) Economy::get('offline.min_seconds')) {
                return $row;
            }
            $mods = $this->game->mods($user);
            $cap = Economy::offlineCapSeconds($mods);
            $seconds = min($away, $cap);
            $damage = $row->dps_at_last_sync * $seconds * Economy::offlineEfficiency($mods);
            $damage = min($damage, Economy::crust($row->age) * (float) Economy::get('offline.max_crusts'));
            $rubble = $damage * Economy::rubbleMult($mods);

            $row->fill([
                'rubble' => $row->rubble + $rubble,
                'earned_age' => $row->earned_age + $rubble,
                'damage_age' => $row->damage_age + $damage,
                'lifetime_damage' => $row->lifetime_damage + $damage,
                'last_sync_at' => now(),
                'offline_report' => ['damage' => $damage, 'seconds' => (int) round($seconds), 'cap_seconds' => $cap, 'away_seconds' => (int) round($away)],
            ])->save();

            $this->progress->recordRun($user, ['offline_collected' => 1, 'offline_seconds' => (int) round($seconds)]);

            return $row;
        });
    }

    // ------------------------------------------------------------------ sync

    /**
     * Check and store one sync (BRIEF 7).
     *
     * @param  array<string, mixed>  $data  validated Pending of engine.ts + node_hits, era_break, timescale
     * @return array<string, mixed>
     */
    public function sync(User $user, array $data): array
    {
        $timescale = $this->timescale($data['timescale'] ?? 1);
        $result = DB::transaction(fn () => $this->applySync($user, $data, $timescale));

        if ($result['ok'] === false) {
            return ['ok' => false, 'reason' => $result['reason'], 'state' => $this->state($user, $timescale, false), 'notices' => []];
        }

        $notices = $result['notices'];
        $row = $this->stateRow($user);
        $notices = [...$notices, ...$this->game->grantRankRewards($user, $row->lifetime_damage)];

        return [
            'ok' => true,
            'state' => $this->state($user, $timescale, false),
            'break' => $result['break'],
            'progress' => $result['progress'],
            'notices' => $notices,
        ];
    }

    /**
     * @param  array<string, mixed>  $d
     * @return array{ok: bool, reason?: string, break?: array<string, mixed>|null, progress?: array<string, mixed>|null, notices?: list<array{kind: string, text: string}>}
     */
    private function applySync(User $user, array $d, float $timescale): array
    {
        $row = GameState::query()->lockForUpdate()->where('user_id', $user->id)->first() ?? $this->stateRow($user);
        $mods = $this->game->mods($user);
        $n = $row->age;
        $sync = (array) Economy::get('sync');

        $reject = function (string $reason) use ($user, $row, $d): array {
            GameRejection::create(['user_id' => $user->id, 'reason' => $reason, 'payload' => $d]);
            $row->update(['last_sync_at' => now()]);

            return ['ok' => false, 'reason' => $reason];
        };

        // 1. Time: the client cannot claim more game time than has passed on the server.
        $elapsed = max(0.0, (float) $d['elapsed']);
        $wall = $row->last_sync_at ? (float) $row->last_sync_at->diffInMilliseconds(now(), true) / 1000 : 0.0;
        if ($elapsed > ($wall + (float) $sync['elapsed_slack_seconds']) * $timescale) {
            return $reject('elapsed');
        }
        $from = $row->age_time;
        $to = $from + $elapsed;

        // 2. Strikes: at most 15 per second (+5); Tireless Hands strike 10 per second while active.
        $clicks = (int) $d['clicks'];
        if ($clicks > $elapsed * (float) Economy::get('click.max_per_second') + (float) $sync['click_slack']) {
            return $reject('clicks');
        }

        // 3. Abilities: owned and off cooldown.
        $used = $row->abilities_used ?? [];
        $owned = $this->game->abilities($user);
        $rockfalls = 0;
        foreach ($d['abilities'] ?? [] as $key) {
            $cfg = Economy::get("abilities.$key");
            $has = $key === 'fire_rush' ? $row->max_age >= (int) $cfg['from_age'] || in_array($key, $owned, true) : in_array($key, $owned, true);
            if ($cfg === null || ! $has) {
                return $reject('ability');
            }
            if (isset($used[$key]) && $row->clock + $elapsed + 2 < $used[$key] + (float) $cfg['cooldown']) {
                return $reject('cooldown');
            }
            $used[$key] = $row->clock;
            $rockfalls += $key === 'rockfall' ? 1 : 0;
        }
        $activeIn = function (string $key) use ($used, $row, $elapsed): bool {
            return isset($used[$key]) && $row->clock - 1 < $used[$key] + (float) Economy::get("abilities.$key.duration")
                && $used[$key] <= $row->clock + $elapsed + 1;
        };
        $tirelessSeconds = $activeIn('tireless_hands') ? min($elapsed, (float) Economy::get('abilities.tireless_hands.duration')) : 0.0;
        if ((int) $d['auto_hits'] > $tirelessSeconds * (float) Economy::get('abilities.tireless_hands.auto_per_second') + 2) {
            return $reject('auto_hits');
        }

        // 4. Purchases: price by formula, cost independent of the order inside the batch.
        $workers = array_map('intval', $row->workers);
        $cost = 0.0;
        $milestones = 0;
        $hired = 0;
        foreach ((array) $d['workers'] as $i => $m) {
            $m = (int) $m;
            if ($m < 0 || $i > 4) {
                return $reject('workers');
            }
            $cost += Economy::bulkCost((int) $i, $workers[$i], $m, $n);
            $milestones += Economy::milestonesCrossed($workers[$i], $workers[$i] + $m);
            $workers[$i] += $m;
            $hired += $m;
        }
        $toolLevels = (int) $d['tool'];
        $cost += Economy::toolBulkCost($row->tool, $toolLevels, $n);
        $tool = $row->tool + $toolLevels;

        // 5. Events against the server schedule (seed per age).
        $keen = (int) ($mods['keen_eye'] ?? 0);
        $fault = (float) Economy::get('events.fault_line.duration') + (float) Economy::get('shop.keen_eye.extra_seconds') * $keen;
        $count = fn (string $kind, float $open) => count(array_filter(
            Economy::eventTimes($kind, $row->seed, $n, $to + 1, $kind === 'fault_line' ? $keen : 0),
            fn (float $t) => $t + $open >= $from - 1,
        ));
        if ((int) $d['fault_lines'] > $count('fault_line', $fault) + 1) {
            return $reject('fault_lines');
        }
        if ((int) $d['geodes'] > $count('geode', (float) Economy::get('events.geode.window')) + 1) {
            return $reject('geodes');
        }
        $this->rollSparkDay($row);
        $sparks = (int) $d['echo_sparks'];
        $sparksLeft = max(0, (int) Economy::get('events.echo_spark.per_day') - $row->sparks_today);
        if ($sparks > min($sparksLeft, $count('echo_spark', (float) Economy::get('events.echo_spark.duration')) + 1)) {
            return $reject('echo_sparks');
        }
        $nodes = $row->heart_nodes + (int) $d['heart_nodes'];
        if ((int) $d['heart_nodes'] > 0 && (! Economy::isHeartSeam($n) || $nodes > (int) Economy::get('heart_seam.nodes')
            || (int) $d['heart_nodes'] * (int) Economy::get('heart_seam.hits_per_node') > $clicks + $row->node_hits + 1)) {
            return $reject('heart_nodes');
        }
        $flasks = (int) $d['flasks'];
        $profile = GameProfile::query()->lockForUpdate()->where('user_id', $user->id)->first();
        if ($flasks > 0 && ($profile === null || $profile->extra_lives < $flasks)) {
            return $reject('flasks');
        }
        $echoes = $row->echoes + $sparks;

        // 6. Damage bound: best possible multipliers in this window.
        $quake = Economy::onceOverlaps('quake_night', $row->seed, $n, $from, $to);
        $vein = Economy::onceOverlaps('hardened_vein', $row->seed, $n, $from, $to);
        $sharp = ($mods['perk'] ?? null) === 'sharp_start' && $from < (float) Economy::get('shop.sharp_start.seconds');
        $dpsHi = Economy::dps($workers, $n, $echoes, $mods, ['quake' => $quake, 'sharpStart' => $sharp, 'workSong' => $activeIn('work_song')]);
        $clickHi = Economy::click($tool, $n, $echoes, $mods, ['quake' => $quake, 'sharpStart' => $sharp, 'fireRush' => $activeIn('fire_rush'), 'vein' => $vein], $dpsHi);
        $bound = $dpsHi * $elapsed
            + $clickHi * ($clicks + (int) $d['auto_hits'])
            + (int) $d['fault_lines'] * ($clickHi * (float) Economy::get('events.fault_line.click_mult') + $dpsHi * (float) Economy::get('events.fault_line.dps_seconds'))
            + (int) $d['geodes'] * $dpsHi * (float) Economy::get('events.geode.dps_seconds')
            + $rockfalls * $dpsHi * (float) Economy::get('abilities.rockfall.dps_seconds');
        $flaskDamage = $flasks * Economy::dps($workers, $n, $echoes, $mods) * (float) Economy::get('shop.time_flask.dps_seconds');
        $bound = ($bound + $flaskDamage) * (float) $sync['damage_slack'] + 1;
        $damage = max(0.0, (float) $d['damage']);
        if ($damage > $bound) {
            return $reject('damage');
        }
        $crustDamage = max(0.0, (float) $d['crust_damage']);
        if ($crustDamage > $damage * Economy::crustMult(Economy::isHeartSeam($n) ? $nodes : 0) * 1.0001 + 1) {
            return $reject('crust_damage');
        }

        // 7. Rubble: earned from damage, purchases paid from it.
        $rubbleGain = $damage * Economy::rubbleMult($mods);
        $rubble = $row->rubble + $rubbleGain - $cost;
        if ($rubble < -1e-6 * max(1.0, $cost)) {
            return $reject('purchases');
        }

        $weekKey = now('UTC')->format('o-W');
        $weekBefore = $this->weekDepth($row, $weekKey);
        $row->fill([
            'rubble' => max(0.0, $rubble),
            'earned_age' => $row->earned_age + $rubbleGain,
            'damage_age' => $row->damage_age + $crustDamage,
            'lifetime_damage' => $row->lifetime_damage + $crustDamage,
            'workers' => $workers,
            'tool' => $tool,
            'echoes' => $echoes,
            'age_time' => $to,
            'clock' => $row->clock + $elapsed,
            'heart_nodes' => Economy::isHeartSeam($n) ? $nodes : 0,
            'node_hits' => max(0, min((int) Economy::get('heart_seam.hits_per_node') - 1, (int) ($d['node_hits'] ?? 0))),
            'abilities_used' => $used,
            'sparks_today' => $row->sparks_today + $sparks,
            'dps_at_last_sync' => Economy::dps($workers, $n, $echoes, $mods),
            'last_sync_at' => now(),
        ]);
        if ($flasks > 0) {
            $profile->decrement('extra_lives', $flasks);
        }

        $stats = [
            'strikes' => $clicks + (int) $d['auto_hits'],
            'fault_lines' => (int) $d['fault_lines'],
            'geodes' => (int) $d['geodes'],
            'workers_hired' => $hired,
            'tool_upgrades' => $toolLevels,
            'abilities_used' => count($d['abilities'] ?? []),
            'milestones' => $milestones,
            'echoes_earned' => $sparks,
            'crust_permille' => (int) floor($crustDamage / Economy::crust($n) * 1000),
        ];

        // 8. Break the age.
        $break = null;
        $notices = [];
        if (! empty($d['era_break'])) {
            if ($row->damage_age < Economy::crust($n) * 0.999999) {
                $row->save();

                return $reject('break_crust');
            }
            if ($row->age_time < Economy::minBreakSeconds($n)) {
                $row->save();

                return $reject('break_time');
            }
            [$break, $breakStats, $notices] = $this->breakAge($user, $row, $mods);
            foreach ($breakStats as $k => $v) {
                $stats[$k] = ($stats[$k] ?? 0) + $v;
            }
        }

        // 9. Rival guilds passed on the weekly board.
        $this->rollWeek($row, $weekKey);
        $weekAfter = $this->weekDepth($row, $weekKey);
        $passed = $row->week_passed ?? [];
        [$week, $hours] = $this->weekClock();
        foreach ((array) Economy::get('rivals') as $rival) {
            $depth = Economy::rivalDepth($rival['key'], $hours, $week);
            if (! in_array($rival['key'], $passed, true) && $weekBefore <= $depth && $weekAfter > $depth) {
                $passed[] = $rival['key'];
                $stats['rivals_passed'] = ($stats['rivals_passed'] ?? 0) + 1;
                $notices[] = ['kind' => 'rival', 'text' => 'You passed '.$rival['name'].'.'];
            }
        }
        $row->week_passed = $passed;
        $row->save();

        $progress = $this->progress->recordRun($user, array_filter($stats));

        return ['ok' => true, 'break' => $break, 'progress' => $progress, 'notices' => [...$notices, ...$progress['notices']]];
    }

    /**
     * Break the current age: Echoes, relic, Flint (once per age per account), reset.
     *
     * @param  array<string, int|string|null>  $mods
     * @return array{0: array<string, mixed>, 1: array<string, int>, 2: list<array{kind: string, text: string}>}
     */
    private function breakAge(User $user, GameState $row, array $mods): array
    {
        $n = $row->age;
        $info = Economy::ageInfo($n);
        $gain = Economy::echoGain($n, $row->earned_age, $mods);
        $multBefore = Economy::echoMult($row->echoes, $mods);
        $echoes = $row->echoes + $gain;
        $flint = $this->progress->grantAge($user, $n, Economy::flintForAge($n));
        $notices = $this->progress->notices();

        if ($n === 10 && $row->fastest_age10 === null) {
            $row->fastest_age10 = (int) $user->created_at->diffInSeconds(now(), true);
        }
        $this->rollWeek($row, now('UTC')->format('o-W'));
        $row->week_ages++;

        $next = $n + 1;
        $row->fill([
            'age' => $next,
            'max_age' => max($row->max_age, $next),
            'echoes' => $echoes,
            'rubble' => 0,
            'earned_age' => 0,
            'damage_age' => 0,
            'workers' => Economy::headStartWorkers((int) ($mods['head_start'] ?? 0)),
            'tool' => 0,
            'age_time' => 0,
            'heart_nodes' => 0,
            'node_hits' => 0,
            'abilities_used' => [],
            'dps_at_last_sync' => Economy::dps(Economy::headStartWorkers((int) ($mods['head_start'] ?? 0)), $next, $echoes, $mods),
            'age_started_at' => now(),
        ]);

        $relic = $this->relicOf($n);
        $built = count((array) Economy::get('ages'));

        return [
            [
                'age' => $n,
                'age_name' => $info['name'],
                'relic' => ['name' => $relic['name'], 'image' => $relic['image'], 'light' => $relic['light'], 'special' => $relic['special']],
                'echoes_gained' => $gain,
                'echoes_total' => $echoes,
                'mult_before' => $multBefore,
                'mult_after' => Economy::echoMult($echoes, $mods),
                'flint' => $flint['coins'],
                'flint_capped' => $flint['capped'],
                'next_age' => ['n' => $next, 'name' => Economy::ageInfo($next)['name']],
            ],
            [
                'ages_broken' => 1,
                'echoes_earned' => $gain,
                'heart_seams' => Economy::isHeartSeam($n) ? 1 : 0,
                'deep_ages' => $n > $built ? 1 : 0,
                'season_points' => (int) Economy::get('season_points.per_age_base') + $n,
            ],
            $notices,
        ];
    }

    // ------------------------------------------------------------------ relics

    /**
     * @return array{age: int, name: string, image: string, light: string, special: bool}
     */
    private function relicOf(int $n): array
    {
        $info = Economy::ageInfo($n);
        if ($info['heart_seam']) {
            return ['age' => $n, 'name' => 'Heart of the '.$info['name'], 'image' => '/game/stone/stone-heart.webp', 'light' => '#f2b544', 'special' => true];
        }
        $index = (int) ceil(min($n, count((array) Economy::get('ages'))) / 2);

        return [
            'age' => $n,
            'name' => 'Relic of the '.$info['name'],
            'image' => sprintf('/img/relics/relic-%02d.webp', $index),
            'light' => $info['light'],
            'special' => false,
        ];
    }

    /**
     * Hall of Relics: one relic per hand-built age, Heart Seam relics of the Deep Strata after them.
     *
     * @return list<array{age: int, name: string, image: string, light: string, unlocked: bool, special: bool}>
     */
    public function relics(GameState $row): array
    {
        $built = count((array) Economy::get('ages'));
        $list = [];
        for ($n = 1; $n <= $built; $n++) {
            $list[] = [...$this->relicOf($n), 'unlocked' => $row->max_age > $n];
        }
        for ($n = $built + 10; $n < $row->max_age; $n += 10) {
            $list[] = [...$this->relicOf($n), 'unlocked' => true];
        }

        return $list;
    }

    // ------------------------------------------------------------------ rivals and board

    /**
     * ISO week number (year * 100 + week) and hours since Monday 00:00 UTC.
     *
     * @return array{0: int, 1: float}
     */
    public function weekClock(?CarbonImmutable $now = null): array
    {
        $now ??= CarbonImmutable::now('UTC');
        $start = $now->startOfWeek(CarbonImmutable::MONDAY);

        return [(int) $now->format('o') * 100 + (int) $now->format('W'), $start->diffInSeconds($now, true) / 3600];
    }

    private function rollWeek(GameState $row, string $weekKey): void
    {
        if ($row->week_key !== $weekKey) {
            $row->week_key = $weekKey;
            $row->week_ages = 0;
            $row->week_passed = [];
        }
    }

    /** Depth on the weekly board: 1 + ages broken this week + crack share of the current age. */
    private function weekDepth(GameState $row, string $weekKey): float
    {
        $ages = $row->week_key === $weekKey ? $row->week_ages : 0;

        return 1 + $ages + min(1.0, $row->damage_age / Economy::crust($row->age));
    }

    private function depthLabel(int $age): string
    {
        return Economy::ageInfo($age)['short'];
    }

    /**
     * The three guilds for the "Rival faces" strip: weekly age and crack.
     *
     * @return list<array{key: string, name: string, color: string, image: string|null, age: int, crack: float, label: string}>
     */
    public function rivalFaces(?GameState $row = null): array
    {
        [$week, $hours] = $this->weekClock();

        return collect((array) Economy::get('rivals'))->map(function (array $r) use ($week, $hours) {
            $depth = Economy::rivalDepth($r['key'], $hours, $week);
            $age = (int) floor($depth);

            return [
                'key' => $r['key'],
                'name' => $r['name'],
                'color' => $r['color'],
                'image' => $this->game->publicImage('img/rivals/rival-'.$r['key'].'.webp'),
                'age' => $age,
                'crack' => round($depth - $age, 3),
                'label' => $this->depthLabel($age),
            ];
        })->values()->all();
    }

    /**
     * Leaderboard (BRIEF 5.2): "week" = the weekly race (the three guilds by formula and the
     * players' depth this week), "all" = all time (the rival ladder from the config and the
     * players' current depth). Sorted by depth = age + crack share. Never empty.
     *
     * @return list<array<string, mixed>>
     */
    public function leaderboard(?User $viewer, string $period = 'week', int $limit = 10): array
    {
        $weekKey = now('UTC')->format('o-W');
        $frames = (array) Site::get('game.season.frames', []);
        $titles = $this->progress->titleCatalog();
        $players = GameState::query()
            ->join('users', 'users.id', '=', 'game_states.user_id')
            ->leftJoin('game_profiles', 'game_profiles.user_id', '=', 'game_states.user_id')
            ->whereNull('users.closed_at')
            ->where(fn ($q) => $q->where('game_states.age', '>', 1)->orWhere('game_states.damage_age', '>', 0))
            ->get(['users.id', 'users.first_name', 'users.last_name', 'game_states.*', 'game_profiles.frame', 'game_profiles.title as title_key'])
            ->map(function ($row) use ($viewer, $period, $weekKey, $frames, $titles) {
                $crack = min(1.0, $row->damage_age / Economy::crust((int) $row->age));
                $depth = $period === 'week' ? $this->weekDepth($row, $weekKey) : $row->age + $crack;

                return [
                    'name' => trim($row->first_name.' '.mb_substr((string) $row->last_name, 0, 1).'.'),
                    'key' => null,
                    'depth' => $depth,
                    'age' => (int) floor($depth),
                    'crack' => round($crack, 3),
                    'echoes' => (int) $row->echoes,
                    'is_rival' => false,
                    'is_you' => $viewer !== null && $viewer->id === $row->user_id,
                    'image' => null,
                    'frame' => $frames[$row->frame]['color'] ?? null,
                    'title' => $titles[$row->title_key] ?? null,
                ];
            })
            ->filter(fn (array $r) => $r['depth'] > 1 || $r['is_you'] || $period === 'all');

        if ($period === 'week') {
            [$week, $hours] = $this->weekClock();
            $rivals = collect((array) Economy::get('rivals'))->map(function (array $r) use ($week, $hours) {
                $depth = Economy::rivalDepth($r['key'], $hours, $week);
                $age = (int) floor($depth);

                return $this->rivalRow($r['key'], $r['name'], $depth, $age * ($age - 1));
            });
        } else {
            $rivals = collect((array) Site::get('game.ladder', []))
                ->map(fn (array $r) => $this->rivalRow($r['key'], $r['name'], $r['age'] + $r['crack'], (int) $r['echoes']));
        }

        return $players->concat($rivals)
            ->sortByDesc('depth')->values()->take($limit)
            ->map(fn (array $r, int $i) => [
                'place' => $i + 1,
                ...$r,
                'label' => $this->depthLabel(max(1, $r['age'])),
                // template fields still read by the home page board until S4 rewrites it
                'score' => (int) round($r['depth'] * 1000),
                'is_bot' => $r['is_rival'],
            ])->all();
    }

    /**
     * @return array<string, mixed>
     */
    private function rivalRow(string $key, string $name, float $depth, int $echoes): array
    {
        $age = (int) floor($depth);

        return [
            'name' => $name,
            'key' => $key,
            'depth' => $depth,
            'age' => $age,
            'crack' => round($depth - $age, 3),
            'echoes' => $echoes,
            'is_rival' => true,
            'is_you' => false,
            'image' => $this->game->publicImage('img/rivals/rival-'.$key.'.webp'),
            'frame' => null,
            'title' => null,
        ];
    }
}
