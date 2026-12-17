<?php

namespace App\Services\Game;

use App\Models\Game\GameCounter;
use App\Models\Game\GameItem;
use App\Models\Game\GameProfile;
use App\Models\Game\GameReward;
use App\Models\Game\GameState;
use App\Models\User;
use App\Models\WalletTransaction;
use App\Services\Wallet;
use App\Support\Site;
use Carbon\CarbonImmutable;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Server-side progress of a player (task 07): lifetime stats, daily / weekly missions, career
 * missions, achievement ranks, honours skins and the season track.
 *
 * Input is only the checked stats of ranked runs (GameService::checkRunStats) and hangar events
 * (purchases, equipped skins). Every reward has a unique key per player (game_rewards), so it
 * is granted once and automatically. Coins go through the Wallet as "earned".
 */
class GameProgress
{
    /** Wallet row types of the rewards (source "earned"). */
    public const MISSION_REWARD = 'mission_reward';

    public const ACHIEVEMENT_REWARD = 'achievement_reward';

    public const SEASON_REWARD = 'season_reward';

    /** Flint for breaking an age the first time (BRIEF 6.6). */
    public const AGE_REWARD = 'age_reward';

    /** Counter bucket of lifetime stats. */
    public const LIFE = 'life';

    /** @var array<string, true>|null reward keys granted to the current user (per call) */
    private ?array $granted = null;

    /** @var list<array{kind: string, text: string}> */
    private array $notices = [];

    public function __construct(private readonly Wallet $wallet, private readonly WorldContent $world) {}

    private function game(): GameService
    {
        return app(GameService::class);
    }

    // ------------------------------------------------------------------ entry points

    /**
     * Count one checked, ranked run: lifetime stats, missions (and season points from them),
     * career, achievements and honours. Returns what moved in this run for the run-end screen.
     *
     * @param  array<string, int>  $stats  checked run stats (see GameService::checkRunStats)
     * @return array<string, mixed>
     */
    public function recordRun(User $user, array $stats, ?CarbonImmutable $now = null): array
    {
        $now ??= CarbonImmutable::now('UTC');
        $this->begin($user, $now);
        $seasonBefore = $this->seasonPoints($user);
        $lifeBefore = $this->counters($user, self::LIFE);
        $shipLevel = 0;
        $achievementsBefore = $this->achievementValues($lifeBefore, $shipLevel);

        $missions = [];
        foreach (['daily' => $this->world->dailyMissions($now), 'weekly' => $this->world->weeklyMissions($now)] as $period => $list) {
            $bucket = $this->bucket($period, $now);
            foreach ($list as $mission) {
                $line = $this->advanceMission($user, $period, $bucket, $mission, $this->runMetric($stats, $mission['metric']));
                if ($line !== null) {
                    $missions[] = $line;
                }
            }
        }

        // Epochstone: every checked stat of a sync is a lifetime counter (EpochService::sync).
        foreach ($stats as $metric => $value) {
            if ($metric !== 'season_points') {
                $this->bump($user, self::LIFE, $metric, (int) $value);
            }
        }
        // Season XP for broken ages (BRIEF 8.3: XP = missions and age breaks)
        $this->addSeasonPoints($user, (int) ($stats['season_points'] ?? 0));

        $life = $this->counters($user, self::LIFE);
        $missions = [...$missions, ...$this->evaluateCareer($user, $life, $lifeBefore)];
        $this->evaluateAchievements($user, $life, $shipLevel);

        $achievementsAfter = $this->achievementValues($life, $shipLevel);
        $achievements = [];
        foreach ((array) Site::get('game.achievements.list', []) as $a) {
            $before = $achievementsBefore[$a['key']];
            $after = $achievementsAfter[$a['key']];
            if ($after <= $before) {
                continue;
            }
            $targets = $this->tierTargets($a);
            $achievements[] = [
                'key' => $a['key'],
                'title' => $a['title'],
                'before' => $before,
                'value' => $after,
                'rank' => $this->rankOf($after, $targets),
                'new_rank' => $this->rankOf($after, $targets) !== $this->rankOf($before, $targets) ? $this->rankOf($after, $targets) : null,
                'next_target' => $this->nextTarget($after, $targets),
            ];
        }

        $points = $this->seasonPoints($user);

        return [
            'counted' => true,
            'missions' => $missions,
            'achievements' => $achievements,
            'season' => $points === $seasonBefore ? null : [
                'name' => (string) Site::get('game.season.name'),
                'gained' => $points - $seasonBefore,
                'points' => $points,
                'step' => $this->seasonStep($points),
                'next_points' => $this->nextSeasonPoints($points),
            ],
            'notices' => $this->notices,
        ];
    }

    /**
     * After a hangar action (upgrade bought, skin equipped, weapon unlocked): career steps,
     * Full Hangar ranks and honours.
     *
     * @return list<array{kind: string, text: string}>
     */
    public function afterHangar(User $user, bool $skinEquipped = false): array
    {
        $this->begin($user, CarbonImmutable::now('UTC'));
        if ($skinEquipped) {
            $this->bump($user, self::LIFE, 'skins_equipped', 1);
        }
        $life = $this->counters($user, self::LIFE);
        $this->evaluateCareer($user, $life, $life);
        $this->evaluateAchievements($user, $life, 0);

        return $this->notices;
    }

    // ------------------------------------------------------------------ page data

    /**
     * Mission progress for the Missions page.
     *
     * @param  array<string, mixed>  $mission
     * @return array{value: int, done: bool}
     */
    public function missionProgress(User $user, string $period, array $mission, ?CarbonImmutable $now = null): array
    {
        $now ??= CarbonImmutable::now('UTC');
        $bucket = $this->bucket($period, $now);
        $value = (int) (GameCounter::query()->where(['user_id' => $user->id, 'bucket' => $bucket, 'metric' => 'mission:'.$mission['key']])->value('value') ?? 0);
        $done = GameReward::query()->where(['user_id' => $user->id, 'key' => 'mission:'.$bucket.':'.$mission['key']])->exists();

        return ['value' => min($value, (int) $mission['target']), 'done' => $done];
    }

    /**
     * Career missions in order: progress, done and locked (the next opens when the previous is done).
     *
     * @return array<string, array{value: int, done: bool, locked: bool}>
     */
    public function careerProgress(User $user): array
    {
        $life = $this->counters($user, self::LIFE);
        $granted = $this->grantedKeysOf($user, 'career');
        $out = [];
        $open = true;
        foreach ((array) Site::get('game.missions.career', []) as $mission) {
            $done = isset($granted['career:'.$mission['key']]);
            $out[$mission['key']] = [
                'value' => min((int) $mission['target'], $this->careerValue($user, $mission['metric'], $life)),
                'done' => $done,
                'locked' => ! $open,
            ];
            $open = $open && $done;
        }

        return $out;
    }

    /**
     * Achievement values and ranks for the Achievements page.
     *
     * @return array<string, array{value: int, rank: string|null, next_target: int|null}>
     */
    public function achievementProgress(User $user): array
    {
        $values = $this->achievementValues($this->counters($user, self::LIFE), 0);
        $out = [];
        foreach ((array) Site::get('game.achievements.list', []) as $a) {
            $targets = $this->tierTargets($a);
            $value = $values[$a['key']];
            $out[$a['key']] = ['value' => $value, 'rank' => $this->rankOf($value, $targets), 'next_target' => $this->nextTarget($value, $targets)];
        }

        return $out;
    }

    /**
     * @return array{points: int, step: int, claimed_steps: list<int>}
     */
    public function seasonProgress(User $user): array
    {
        $points = $this->seasonPoints($user);
        $prefix = 'season:'.Site::get('game.season.key').':step-';
        $claimed = GameReward::query()->where('user_id', $user->id)->where('kind', 'season')->pluck('key')
            ->filter(fn (string $key) => str_starts_with($key, $prefix))
            ->map(fn (string $key) => (int) substr($key, strlen($prefix)))
            ->sort()->values()->all();

        return ['points' => $points, 'step' => $this->seasonStep($points), 'claimed_steps' => $claimed];
    }

    public function seasonPoints(User $user): int
    {
        return (int) (GameCounter::query()->where(['user_id' => $user->id, 'bucket' => $this->seasonBucket(), 'metric' => 'points'])->value('value') ?? 0);
    }

    /**
     * Every title that can be earned: key => label (silver achievement titles, season titles).
     *
     * @return array<string, string>
     */
    public function titleCatalog(): array
    {
        $titles = [];
        foreach ((array) Site::get('game.achievements.list', []) as $a) {
            $titles[Str::slug($a['silver_title'])] = $a['silver_title'];
        }
        foreach ((array) Site::get('game.season.track', []) as $step) {
            if (isset($step['reward']['title'])) {
                $titles[Str::slug($step['reward']['title'])] = $step['reward']['title'];
            }
        }

        return $titles;
    }

    /**
     * Titles the player has earned: key => label.
     *
     * @return array<string, string>
     */
    public function ownedTitles(User $user): array
    {
        $titles = [];
        foreach ($this->rewardRows($user) as $reward) {
            if (isset($reward['title']) && is_string($reward['title'])) {
                $titles[Str::slug($reward['title'])] = $reward['title'];
            }
        }

        return $titles;
    }

    /**
     * Trails: every season trail with its colour and whether the player owns it.
     *
     * @return list<array{key: string, title: string, color: string, owned: bool, condition: string}>
     */
    public function trails(User $user): array
    {
        $owned = [];
        foreach ($this->rewardRows($user) as $reward) {
            if (isset($reward['trail'])) {
                $owned[$reward['trail']] = $reward;
            }
        }

        $season = (array) Site::get('game.season', []);
        $list = [];
        foreach ($season['trails'] ?? [] as $key => $trail) {
            $step = collect($season['track'] ?? [])->first(fn (array $s) => ($s['reward']['trail'] ?? null) === $key);
            $list[$key] = [
                'key' => (string) $key,
                'title' => $trail['title'],
                'color' => $trail['color'],
                'owned' => isset($owned[$key]),
                'condition' => $step ? $season['name'].', track step '.$step['step'] : $season['name'],
            ];
        }
        // Trails from earlier seasons stay with the player even when the season config changes.
        foreach ($owned as $key => $reward) {
            $list[$key] ??= ['key' => (string) $key, 'title' => $reward['trail_title'] ?? 'Trail', 'color' => $reward['trail_color'] ?? '#fcd34d', 'owned' => true, 'condition' => ''];
        }

        return array_values($list);
    }

    // ------------------------------------------------------------------ missions

    /**
     * @param  array<string, mixed>  $mission
     * @return array<string, mixed>|null the line for the run-end screen, null when nothing moved
     */
    private function advanceMission(User $user, string $period, string $bucket, array $mission, int $value): ?array
    {
        $key = 'mission:'.$bucket.':'.$mission['key'];
        if ($value <= 0 || isset($this->granted[$key])) {
            return null;
        }

        $metric = 'mission:'.$mission['key'];
        $before = $this->counter($user, $bucket, $metric);
        $after = $mission['scope'] === 'run'
            ? $this->raise($user, $bucket, $metric, $value)
            : $this->bump($user, $bucket, $metric, $value);
        if ($after <= $before) {
            return null;
        }

        $target = (int) $mission['target'];
        $done = $after >= $target && $this->grant($user, $key, 'mission', $mission['reward'], 'Mission: '.$mission['title']);

        return [
            'key' => $mission['key'],
            'title' => $mission['title'],
            'period' => $period,
            'value' => min($after, $target),
            'target' => $target,
            'done' => $done,
            'reward_label' => $this->rewardLabel($mission['reward']),
        ];
    }

    /**
     * Career missions are one-time and in order. A step whose condition was already met opens
     * and completes as soon as the previous one is done.
     *
     * @param  array<string, int>  $life
     * @param  array<string, int>  $lifeBefore
     * @return list<array<string, mixed>>
     */
    private function evaluateCareer(User $user, array $life, array $lifeBefore): array
    {
        $lines = [];
        foreach ((array) Site::get('game.missions.career', []) as $mission) {
            $key = 'career:'.$mission['key'];
            if (isset($this->granted[$key])) {
                continue;
            }
            $value = $this->careerValue($user, $mission['metric'], $life);
            $target = (int) $mission['target'];
            $done = $value >= $target && $this->grant($user, $key, 'career', $mission['reward'], 'Career: '.$mission['title']);
            if ($done || $value > $this->careerValue($user, $mission['metric'], $lifeBefore)) {
                $lines[] = [
                    'key' => $mission['key'],
                    'title' => $mission['title'],
                    'period' => 'career',
                    'value' => min($value, $target),
                    'target' => $target,
                    'done' => $done,
                    'reward_label' => $this->rewardLabel($mission['reward']),
                ];
            }
            if (! $done) {
                break;
            }
        }

        return $lines;
    }

    /**
     * @param  array<string, int>  $life
     */
    private function careerValue(User $user, string $metric, array $life): int
    {
        $state = in_array($metric, ['max_age_broken', 'relics', 'guild_rank'], true)
            ? GameState::query()->where('user_id', $user->id)->first()
            : null;

        return match ($metric) {
            'max_age_broken' => $state ? $state->max_age - 1 : 0,
            'relics' => $state ? min($state->max_age - 1, count((array) Economy::get('ages'))) : 0,
            'guild_rank' => $state ? Economy::guildRank($state->lifetime_damage) : 0,
            'skin_equipped' => (int) ($life['skins_equipped'] ?? 0),
            default => (int) ($life[$metric] ?? 0),
        };
    }

    /**
     * Value of a mission metric in one checked run.
     *
     * @param  array<string, int>  $stats
     */
    private function runMetric(array $stats, string $metric): int
    {
        return $metric === 'runs' ? 1 : (int) ($stats[$metric] ?? 0);
    }

    // ------------------------------------------------------------------ achievements

    /**
     * @param  array<string, int>  $life
     * @return array<string, int>
     */
    private function achievementValues(array $life, int $shipLevel): array
    {
        $values = [];
        foreach ((array) Site::get('game.achievements.list', []) as $a) {
            $values[$a['key']] = match ($a['metric']) {
                'night_work' => intdiv((int) ($life['offline_seconds'] ?? 0), 3600),
                default => (int) ($life[$a['metric']] ?? 0),
            };
        }

        return $values;
    }

    /**
     * Rank targets of an achievement: rank => target ('all' = every upgrade level).
     *
     * @param  array<string, mixed>  $achievement
     * @return array<string, int>
     */
    private function tierTargets(array $achievement): array
    {
        $targets = [];
        foreach (array_keys((array) Site::get('game.achievements.ranks', [])) as $i => $rank) {
            $tier = $achievement['tiers'][$i];
            $targets[$rank] = $tier === 'all' ? $this->maxUpgradeLevels() : (int) $tier;
        }

        return $targets;
    }

    private function maxUpgradeLevels(): int
    {
        return (int) collect(Site::get('game.items', []))->where('type', 'upgrade')->sum(fn (array $item): int => count($item['prices']));
    }

    /**
     * @param  array<string, int>  $targets
     */
    private function rankOf(int $value, array $targets): ?string
    {
        $rank = null;
        foreach ($targets as $name => $target) {
            if ($value >= $target) {
                $rank = $name;
            }
        }

        return $rank;
    }

    /**
     * @param  array<string, int>  $targets
     */
    private function nextTarget(int $value, array $targets): ?int
    {
        foreach ($targets as $target) {
            if ($value < $target) {
                return $target;
            }
        }

        return null;
    }

    /**
     * Grant every reached rank (Bronze: coins, Silver: coins + title, Gold / Diamond: count
     * toward honours), then every honours skin whose condition is met.
     *
     * @param  array<string, int>  $life
     */
    private function evaluateAchievements(User $user, array $life, int $shipLevel): void
    {
        $config = (array) Site::get('game.achievements', []);
        $ranks = (array) ($config['ranks'] ?? []);
        $values = $this->achievementValues($life, $shipLevel);
        $reached = [];

        foreach ($config['list'] ?? [] as $a) {
            foreach ($this->tierTargets($a) as $rank => $target) {
                if ($values[$a['key']] < $target) {
                    break;
                }
                $reached[$rank][] = $a['key'];
                $reward = (array) ($config['rank_rewards'][$rank] ?? []);
                if (($reward['title'] ?? false) === true) {
                    $reward['title'] = $a['silver_title'];
                }
                $this->grant($user, 'ach:'.$a['key'].':'.$rank, 'achievement', $reward, 'Achievement: '.$a['title'].' '.$ranks[$rank]);
            }
        }

        $total = count($config['list'] ?? []);
        foreach ($config['honours'] ?? [] as $honour) {
            $unlock = $honour['unlock'];
            $met = match (true) {
                isset($unlock['achievement']) => in_array($unlock['achievement'], $reached[$unlock['rank']] ?? [], true),
                isset($unlock['any']) => count($reached[$unlock['any']] ?? []) >= (int) $unlock['count'],
                isset($unlock['all']) => $total > 0 && count($reached[$unlock['all']] ?? []) >= $total,
                default => false,
            };
            if ($met) {
                $this->grant($user, 'honour:'.$honour['key'], 'honour', ['skin' => $honour['key']], 'Honours skin: '.$honour['title']);
            }
        }
    }

    // ------------------------------------------------------------------ season

    private function seasonBucket(): string
    {
        return 'season:'.Site::get('game.season.key');
    }

    public function addSeasonPoints(User $user, int $points): void
    {
        if ($points <= 0) {
            return;
        }
        $total = $this->bump($user, $this->seasonBucket(), 'points', $points);
        $season = (array) Site::get('game.season', []);
        foreach ($season['track'] ?? [] as $step) {
            if ($total >= (int) $step['points']) {
                $this->grant($user, 'season:'.$season['key'].':step-'.$step['step'], 'season', $step['reward'], $season['name'].', step '.$step['step']);
            }
        }
    }

    private function seasonStep(int $points): int
    {
        $step = 0;
        foreach ((array) Site::get('game.season.track', []) as $s) {
            if ($points >= (int) $s['points']) {
                $step = (int) $s['step'];
            }
        }

        return $step;
    }

    private function nextSeasonPoints(int $points): ?int
    {
        foreach ((array) Site::get('game.season.track', []) as $s) {
            if ($points < (int) $s['points']) {
                return (int) $s['points'];
            }
        }

        return null;
    }

    // ------------------------------------------------------------------ rewards

    /**
     * Grant a fixed reward once. The row in game_rewards (unique per user and key) is written in
     * the same transaction as its effect: coins (Wallet, source earned), Extra Lives, a skin, a
     * title or a trail (titles and trails are read from these rows).
     *
     * @param  array<string, mixed>  $reward
     */
    private function grant(User $user, string $key, string $kind, array $reward, string $label): bool
    {
        if (isset($this->granted[$key])) {
            return false;
        }
        if (isset($reward['trail'])) {
            $trail = Site::get('game.season.trails.'.$reward['trail'], []);
            $reward['trail_title'] = $trail['title'] ?? 'Trail';
            $reward['trail_color'] = $trail['color'] ?? null;
        }
        // Daily limit of earned Flint (BRIEF 6.6): missions, achievement ranks and age breaks share
        // it; Guild Rank milestones and the season track do not count against it.
        $type = match ($kind) {
            'achievement' => self::ACHIEVEMENT_REWARD,
            'season' => self::SEASON_REWARD,
            'age' => self::AGE_REWARD,
            default => self::MISSION_REWARD,
        };
        if ((int) ($reward['coins'] ?? 0) > 0 && in_array($type, (array) Site::get('game.earn.capped_types', []), true)) {
            $left = max(0, (int) Site::get('game.earn.per_day_max') - $this->earnedToday($user));
            if ($left < (int) $reward['coins']) {
                $reward['capped_from'] = (int) $reward['coins'];
                $reward['coins'] = $left;
            }
        }
        $rewardLabel = $this->rewardLabel($reward);

        try {
            DB::transaction(function () use ($user, $key, $kind, $reward, $label, $rewardLabel, $type) {
                GameReward::create(['user_id' => $user->id, 'key' => $key, 'kind' => $kind, 'reward' => $reward + ['label' => $label]]);

                $coins = (int) ($reward['coins'] ?? 0);
                if ($coins > 0) {
                    $this->wallet->earn($user, $coins, $type, $label.' ('.$rewardLabel.')', ['reward' => $key]);
                }
                if (isset($reward['frame'])) {
                    GameProfile::query()->where('user_id', $user->id)->update(['frame' => $reward['frame']]);
                }
                if ((int) ($reward['lives'] ?? 0) > 0) {
                    GameProfile::query()->where('user_id', $user->id)->increment('extra_lives', (int) $reward['lives']);
                }
                if (isset($reward['skin'])) {
                    GameItem::query()->updateOrCreate(['user_id' => $user->id, 'item_key' => $reward['skin']], ['level' => 1]);
                }
            });
        } catch (UniqueConstraintViolationException) {
            $this->granted[$key] = true;

            return false;
        }
        $this->granted[$key] = true;

        $this->notice($kind, $label, $reward, $rewardLabel);
        if ((int) ($reward['season_points'] ?? 0) > 0) {
            $this->addSeasonPoints($user, (int) $reward['season_points']);
        }

        return true;
    }

    /**
     * Notices for the run-end screen: mission done, rank reached, new title, skin, trail.
     *
     * @param  array<string, mixed>  $reward
     */
    private function notice(string $kind, string $label, array $reward, string $rewardLabel): void
    {
        $plain = array_diff_key($reward, array_flip(['title', 'skin', 'trail', 'trail_title', 'trail_color']));
        $short = $this->rewardLabel($plain);
        $this->notices[] = match ($kind) {
            'achievement' => ['kind' => 'rank', 'text' => str_replace('Achievement: ', '', $label).' rank reached'.($short !== '' ? ': +'.$short : '')],
            'honour' => ['kind' => 'skin', 'text' => 'Mark unlocked: '.str_replace('Honours skin: ', '', $label).'. Equip it in the Workshop.'],
            'age' => ['kind' => 'age', 'text' => $label.': +'.$rewardLabel],
            'season' => ['kind' => 'season', 'text' => $label.': '.$rewardLabel],
            default => ['kind' => 'mission', 'text' => $label.' complete: +'.$rewardLabel],
        };
        if (isset($reward['title']) && is_string($reward['title'])) {
            $this->notices[] = ['kind' => 'title', 'text' => 'New title: '.$reward['title'].'. Choose it in the Workshop.'];
        }
        if ($kind === 'season' && isset($reward['skin'])) {
            $this->notices[] = ['kind' => 'skin', 'text' => 'Mark unlocked: '.($this->game()->item($reward['skin'])['title'] ?? $reward['skin']).'.'];
        }
        if (isset($reward['trail'])) {
            $this->notices[] = ['kind' => 'trail', 'text' => 'Trail unlocked: '.($reward['trail_title'] ?? 'Trail').'. Equip it in the hangar.'];
        }
    }

    /**
     * @param  array<string, mixed>  $reward
     */
    private function rewardLabel(array $reward): string
    {
        $label = $this->world->rewardLabel(
            array_intersect_key($reward, array_flip(['coins', 'title', 'trail', 'lives', 'skin', 'frame'])),
            (array) Site::get('game.season', []),
        );
        if (isset($reward['skin']) && ! collect(Site::get('game.season.skins', []))->contains('key', $reward['skin'])) {
            $label = str_replace($reward['skin'], $this->game()->item($reward['skin'])['title'] ?? $reward['skin'], $label);
        }
        if ((int) ($reward['season_points'] ?? 0) > 0) {
            $label .= ($label !== '' ? ' + ' : '').$reward['season_points'].' Season XP';
        }

        return $label;
    }

    /**
     * Rewards of the player that carry a title or a trail.
     *
     * @return list<array<string, mixed>>
     */
    private function rewardRows(User $user): array
    {
        return GameReward::query()->where('user_id', $user->id)->whereIn('kind', ['achievement', 'season'])
            ->orderBy('id')->pluck('reward')->all();
    }

    /**
     * Flint for breaking age $n the first time (once per account, inside the daily limit).
     *
     * @return array{coins: int, capped: bool}
     */
    public function grantAge(User $user, int $n, int $coins): array
    {
        $this->begin($user, CarbonImmutable::now('UTC'));
        $before = $this->earnedToday($user);
        $granted = $this->grant($user, 'age:'.$n, 'age', ['coins' => $coins], 'Age '.$n.' broken');
        $got = $this->earnedToday($user) - $before;

        return ['coins' => $got, 'capped' => $granted && $got < $coins];
    }

    /**
     * Earned Flint today (UTC) that counts against the daily limit.
     */
    public function earnedToday(User $user): int
    {
        return (int) WalletTransaction::query()
            ->where('user_id', $user->id)
            ->whereIn('type', (array) Site::get('game.earn.capped_types', []))
            ->where('created_at', '>=', now('UTC')->startOfDay())
            ->sum('amount');
    }

    /**
     * Notices collected since the last begin() (rank reached, mission done, mark unlocked).
     *
     * @return list<array{kind: string, text: string}>
     */
    public function notices(): array
    {
        return $this->notices;
    }

    // ------------------------------------------------------------------ counters

    private function begin(User $user, CarbonImmutable $now): void
    {
        $this->notices = [];
        $buckets = [$this->bucket('daily', $now), $this->bucket('weekly', $now)];
        $this->granted = GameReward::query()->where('user_id', $user->id)
            ->where(fn ($q) => $q->where('kind', '!=', 'mission')
                ->orWhere(fn ($q) => $q->where('key', 'like', 'mission:'.$buckets[0].':%')->orWhere('key', 'like', 'mission:'.$buckets[1].':%')))
            ->pluck('key')->flip()->map(fn () => true)->all();
    }

    /**
     * @return array<string, true>
     */
    private function grantedKeysOf(User $user, string $kind): array
    {
        return GameReward::query()->where('user_id', $user->id)->where('kind', $kind)->pluck('key')->flip()->map(fn () => true)->all();
    }

    public function bucket(string $period, CarbonImmutable $now): string
    {
        return $period === 'weekly' ? 'w'.$now->format('o-W') : 'd'.$now->format('Y-m-d');
    }

    /**
     * @return array<string, int>
     */
    private function counters(User $user, string $bucket): array
    {
        return GameCounter::query()->where(['user_id' => $user->id, 'bucket' => $bucket])
            ->pluck('value', 'metric')->map(fn ($v) => (int) $v)->all();
    }

    private function counter(User $user, string $bucket, string $metric): int
    {
        return (int) (GameCounter::query()->where(['user_id' => $user->id, 'bucket' => $bucket, 'metric' => $metric])->value('value') ?? 0);
    }

    private function row(User $user, string $bucket, string $metric): GameCounter
    {
        return GameCounter::query()->createOrFirst(['user_id' => $user->id, 'bucket' => $bucket, 'metric' => $metric], ['value' => 0]);
    }

    /**
     * Add to a counter (atomic), returns the new value.
     */
    private function bump(User $user, string $bucket, string $metric, int $delta): int
    {
        if ($delta <= 0) {
            return $this->counter($user, $bucket, $metric);
        }
        $row = $this->row($user, $bucket, $metric);
        GameCounter::query()->whereKey($row->id)->increment('value', $delta);

        return $this->counter($user, $bucket, $metric);
    }

    /**
     * Raise a counter to at least $value (best of), returns the new value.
     */
    private function raise(User $user, string $bucket, string $metric, int $value): int
    {
        if ($value <= 0) {
            return $this->counter($user, $bucket, $metric);
        }
        $row = $this->row($user, $bucket, $metric);
        GameCounter::query()->whereKey($row->id)->where('value', '<', $value)->update(['value' => $value]);

        return $this->counter($user, $bucket, $metric);
    }
}
