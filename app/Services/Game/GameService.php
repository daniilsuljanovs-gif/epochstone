<?php

namespace App\Services\Game;

use App\Models\Game\GameItem;
use App\Models\Game\GameLevelReward;
use App\Models\Game\GameProfile;
use App\Models\Game\GameState;
use App\Models\User;
use App\Models\WalletTransaction;
use App\Services\Wallet;
use App\Support\Site;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use RuntimeException;

/**
 * Server side of the Workshop (BRIEF 6): catalog bought with Flint, purchases, marks, perks,
 * Time Flasks and Guild Rank rewards. The client never decides prices, balances or rewards.
 * The game state itself (ages, Rubble, workers, sync) is in EpochService.
 */
class GameService
{
    private const PROFILE_DEFAULTS = ['weapon' => 'none', 'skin' => 'plain', 'extra_lives' => 0, 'best_score' => 0];

    /** Wallet row types of Flint earned in play (source "earned"). */
    public const LEVEL_REWARD = 'level_reward';

    public function __construct(private readonly Wallet $wallet) {}

    public function progress(): GameProgress
    {
        return app(GameProgress::class);
    }

    /**
     * @return array<string, array<string, mixed>>
     */
    public function catalog(): array
    {
        $items = [];
        foreach (Site::get('game.items', []) as $item) {
            $items[$item['key']] = $item;
        }
        foreach ($this->awardSkins() as $item) {
            $items[$item['key']] ??= $item;
        }

        return $items;
    }

    /**
     * Marks that are never sold: honours (achievements), rank marks (Guild Rank) and season marks.
     * They join the catalog as skins with `award` set and no price; the purchase API rejects them.
     *
     * @return list<array<string, mixed>>
     */
    public function awardSkins(): array
    {
        $achievements = (array) Site::get('game.achievements', []);
        $ranks = (array) ($achievements['ranks'] ?? []);
        $titles = collect($achievements['list'] ?? [])->pluck('title', 'key');
        $skins = [];
        foreach ($achievements['honours'] ?? [] as $h) {
            $unlock = $h['unlock'];
            $condition = ($titles[$unlock['achievement'] ?? ''] ?? 'Achievement').' at '.($ranks[$unlock['rank'] ?? ''] ?? 'Gold');
            $skins[] = [...$h, 'type' => 'skin', 'award' => 'honour', 'condition' => $condition];
        }
        foreach (Site::get('game.rank_skins', []) as $skin) {
            $skins[] = [...$skin, 'type' => 'skin', 'award' => 'rank', 'condition' => 'Guild Rank '.$skin['rank']];
        }
        $season = (array) Site::get('game.season', []);
        foreach ($season['skins'] ?? [] as $skin) {
            $step = collect($season['track'] ?? [])->first(fn (array $s) => ($s['reward']['skin'] ?? null) === $skin['key']);
            $skins[] = [...$skin, 'type' => 'skin', 'award' => 'season',
                'condition' => ($season['name'] ?? 'Season').($step ? ', track step '.$step['step'] : '')];
        }

        return $skins;
    }

    /**
     * @return array<string, mixed>|null
     */
    public function item(string $key): ?array
    {
        return $this->catalog()[$key] ?? null;
    }

    public function profile(User $user): GameProfile
    {
        return GameProfile::query()->firstOrCreate(['user_id' => $user->id], self::PROFILE_DEFAULTS);
    }

    /**
     * Owned items: key => level. Free items are always owned.
     *
     * @return array<string, int>
     */
    public function owned(User $user): array
    {
        $owned = GameItem::query()->where('user_id', $user->id)->pluck('level', 'item_key')->map(fn ($l) => (int) $l)->all();
        foreach ($this->catalog() as $key => $item) {
            if (! isset($item['award']) && in_array($item['type'], ['ability', 'skin', 'perk'], true) && (int) ($item['price'] ?? 0) === 0) {
                $owned[$key] = max(1, $owned[$key] ?? 0);
            }
        }

        return $owned;
    }

    /**
     * Levels of the permanent upgrades and the active perk, as the formulas expect them.
     *
     * @return array<string, int|string|null>
     */
    public function mods(User $user): array
    {
        $owned = $this->owned($user);
        $mods = [];
        foreach ($this->catalog() as $key => $item) {
            if ($item['type'] === 'upgrade') {
                $mods[$key] = $owned[$key] ?? 0;
            }
        }
        $perk = $this->profile($user)->perk;
        $mods['perk'] = $perk !== null && ($owned[$perk] ?? 0) > 0 ? $perk : null;

        return $mods;
    }

    /**
     * Abilities the player has bought (Fire Rush is free from age 2, the engine checks the age).
     *
     * @return list<string>
     */
    public function abilities(User $user): array
    {
        $owned = $this->owned($user);

        return collect($this->catalog())
            ->filter(fn (array $item, string $key) => $item['type'] === 'ability' && ($owned[$key] ?? 0) > 0 && (int) ($item['price'] ?? 0) > 0)
            ->keys()->values()->all();
    }

    /**
     * Time Flasks bought today (UTC).
     */
    public function flasksBoughtToday(User $user): int
    {
        return WalletTransaction::query()
            ->where('user_id', $user->id)
            ->where('type', 'spend')
            ->where('meta->item', 'time_flask')
            ->where('created_at', '>=', now('UTC')->startOfDay())
            ->count();
    }

    /**
     * Price of the next purchase of an item, or null if it cannot be bought now.
     *
     * @param  array<string, mixed>  $item
     */
    public function nextPrice(array $item, int $ownedLevel, int $flasks, int $flasksToday): ?int
    {
        if (isset($item['award'])) {
            return null;
        }

        return match ($item['type']) {
            'upgrade' => $item['prices'][$ownedLevel] ?? null,
            'flask' => $flasks < (int) $item['max_stock'] && $flasksToday < (int) $item['per_day'] ? (int) $item['price'] : null,
            default => $ownedLevel > 0 ? null : (int) $item['price'],
        };
    }

    /**
     * Workshop part of the game state (items, loadout, Guild Rank, earned Flint today).
     *
     * @return array<string, mixed>
     */
    public function workshop(User $user, float $lifetimeDamage): array
    {
        $this->grantRankRewards($user, $lifetimeDamage);
        $profile = $this->profile($user);
        $owned = $this->owned($user);
        $mods = $this->mods($user);
        $flasksToday = $this->flasksBoughtToday($user);

        $items = [];
        foreach ($this->catalog() as $key => $item) {
            $level = $owned[$key] ?? 0;
            $items[] = [
                'key' => $key,
                'type' => $item['type'],
                'title' => $item['title'],
                'description' => $item['description'],
                'level' => $level,
                'max_level' => $item['type'] === 'upgrade' ? count($item['prices']) : 1,
                'next_price' => $this->nextPrice($item, $level, $profile->extra_lives, $flasksToday),
                'price' => $item['type'] === 'upgrade' ? (int) $item['prices'][0] : (int) ($item['price'] ?? 0),
                'owned' => $level > 0,
                'equipped' => ($item['type'] === 'skin' && $profile->skin === $key) || ($item['type'] === 'perk' && $mods['perk'] === $key),
                'award' => $item['award'] ?? null,
                'condition' => $item['condition'] ?? null,
                'color' => $item['color'] ?? null,
                'accent' => $item['accent'] ?? null,
                'image' => $this->publicImage($item['type'] === 'skin' ? 'img/skins/skin-'.$key.'.webp' : 'img/icons/icon-'.$key.'.webp'),
                'stock' => $item['type'] === 'flask' ? $profile->extra_lives : null,
                'left_today' => $item['type'] === 'flask' ? max(0, (int) $item['per_day'] - $flasksToday) : null,
            ];
        }

        $titles = $this->progress()->ownedTitles($user);

        return [
            'balance' => (int) $user->fresh()->balance,
            'items' => $items,
            'loadout' => [
                'skin' => $profile->skin,
                'perk' => $mods['perk'],
                'title' => $titles[$profile->title] ?? null,
                'frame' => $profile->frame,
            ],
            'titles' => collect($titles)->map(fn (string $label, string $key) => ['key' => $key, 'label' => $label])->values()->all(),
            'rank' => $this->rank($user, $lifetimeDamage),
            'earn' => [
                'daily_cap' => (int) Site::get('game.earn.per_day_max'),
                'today' => $this->progress()->earnedToday($user),
            ],
        ];
    }

    /**
     * URL of a file in public/, or null when the file is missing.
     */
    public function publicImage(string $path): ?string
    {
        return is_file(public_path($path)) ? '/'.$path : null;
    }

    /**
     * Guild Rank, the damage of the next rank and the milestones with their fixed rewards.
     *
     * @return array{rank: int, lifetime_damage: float, next_rank_at: float|null, milestones: list<array{rank: int, reward: string, claimed: bool}>}
     */
    public function rank(User $user, float $lifetimeDamage): array
    {
        $rank = Economy::guildRank($lifetimeDamage);
        $claimed = GameLevelReward::query()->where('user_id', $user->id)->pluck('level')->map(fn ($l) => (int) $l)->all();
        $milestones = [];
        foreach (Site::get('game.guild_ranks', []) as $at => $reward) {
            $milestones[] = ['rank' => (int) $at, 'reward' => $this->rewardLabel($reward), 'claimed' => in_array((int) $at, $claimed, true)];
        }

        return [
            'rank' => $rank,
            'lifetime_damage' => $lifetimeDamage,
            'next_rank_at' => $rank < (int) Economy::get('guild_rank.max') ? Economy::damageForRank($rank + 1) : null,
            'milestones' => $milestones,
        ];
    }

    /**
     * @param  array{coins?: int, item?: string}  $reward
     */
    private function rewardLabel(array $reward): string
    {
        $parts = [];
        if (isset($reward['coins'])) {
            $parts[] = number_format((int) $reward['coins']).' '.Site::get('coin.name');
        }
        if (isset($reward['item'])) {
            $parts[] = $this->item($reward['item'])['title'] ?? $reward['item'];
        }

        return implode(' + ', $parts);
    }

    /**
     * Grant every reached Guild Rank reward that was not granted yet (unique per user and rank).
     *
     * @return list<array{kind: string, text: string}>
     */
    public function grantRankRewards(User $user, float $lifetimeDamage): array
    {
        $rank = Economy::guildRank($lifetimeDamage);
        $claimed = GameLevelReward::query()->where('user_id', $user->id)->pluck('level')->map(fn ($l) => (int) $l)->all();
        $notices = [];

        foreach (Site::get('game.guild_ranks', []) as $at => $reward) {
            $at = (int) $at;
            if ($rank < $at || in_array($at, $claimed, true)) {
                continue;
            }

            try {
                DB::transaction(function () use ($user, $at, $reward) {
                    GameLevelReward::create(['user_id' => $user->id, 'level' => $at, 'reward' => $reward]);
                    $coins = (int) ($reward['coins'] ?? 0);
                    if (isset($reward['item'])) {
                        if (($this->owned($user)[$reward['item']] ?? 0) < 1) {
                            GameItem::query()->updateOrCreate(['user_id' => $user->id, 'item_key' => $reward['item']], ['level' => 1]);
                        }
                    }
                    if ($coins > 0) {
                        $this->wallet->earn($user, $coins, self::LEVEL_REWARD, 'Guild Rank '.$at.' reward: '.$this->rewardLabel($reward), ['level' => $at]);
                    }
                });
                $notices[] = ['kind' => 'rank', 'text' => 'Guild Rank '.$at.': +'.$this->rewardLabel($reward)];
            } catch (UniqueConstraintViolationException) {
                // Granted by a parallel request.
            }
        }

        return $notices;
    }

    /**
     * Buy one item (or the next level of an upgrade) with Flint.
     */
    public function purchase(User $user, string $key): void
    {
        $item = $this->item($key) ?? throw ValidationException::withMessages(['item' => 'Unknown item.']);
        if (isset($item['award'])) {
            throw ValidationException::withMessages(['item' => 'This mark is not sold. '.$item['condition'].'.']);
        }

        DB::transaction(function () use ($user, $key, $item) {
            $profile = GameProfile::query()->lockForUpdate()->firstOrCreate(['user_id' => $user->id], self::PROFILE_DEFAULTS);
            $level = $this->owned($user)[$key] ?? 0;
            $price = $this->nextPrice($item, $level, $profile->extra_lives, $this->flasksBoughtToday($user));

            if ($price === null) {
                throw ValidationException::withMessages(['item' => match ($item['type']) {
                    'flask' => 'You can buy '.$item['per_day'].' Time Flasks a day and hold '.$item['max_stock'].'.',
                    'upgrade' => 'This upgrade is at its last level.',
                    default => 'You already own this.',
                }]);
            }
            if ($price === 0) {
                throw ValidationException::withMessages(['item' => 'This one is free.']);
            }

            $label = $item['type'] === 'upgrade' ? $item['title'].' level '.($level + 1) : $item['title'];

            try {
                $this->wallet->debit($user, $price, 'spend', 'Workshop: '.$label, ['item' => $key, 'level' => $level + 1]);
            } catch (RuntimeException) {
                $need = $price - (int) $user->fresh()->balance;
                throw ValidationException::withMessages(['item' => 'Not enough '.Site::get('coin.name').'. You need '.$need.' more.']);
            }

            if ($item['type'] === 'flask') {
                $profile->increment('extra_lives');

                return;
            }

            GameItem::query()->updateOrCreate(['user_id' => $user->id, 'item_key' => $key], ['level' => $level + 1]);
        });

        $this->progress()->afterHangar($user);
    }

    /**
     * Equip a mark, a perk (only between ages) or an earned title ('none' clears the title).
     */
    public function equip(User $user, string $slot, string $key): void
    {
        if ($slot === 'title') {
            if ($key !== 'none' && ! array_key_exists($key, $this->progress()->ownedTitles($user))) {
                throw ValidationException::withMessages(['item' => 'Earn this title first.']);
            }
            $this->profile($user)->update(['title' => $key === 'none' ? null : $key]);

            return;
        }

        $item = $this->item($key);
        if ($item === null || $item['type'] !== $slot || ! in_array($slot, ['skin', 'perk'], true)) {
            throw ValidationException::withMessages(['item' => 'This item cannot be equipped here.']);
        }
        if (($this->owned($user)[$key] ?? 0) < 1) {
            throw ValidationException::withMessages(['item' => $item['type'] === 'perk' ? 'Buy this perk first.' : 'Unlock this mark first.']);
        }

        if ($slot === 'perk') {
            $state = GameState::query()->where('user_id', $user->id)->first();
            $betweenAges = $state === null || $state->age_time < 10 || $state->damage_age >= Economy::crust($state->age);
            if (! $betweenAges) {
                throw ValidationException::withMessages(['item' => 'Perks change between ages: at the start of an age or once its Crust is broken.']);
            }
        }

        $profile = $this->profile($user);
        $changed = $profile->{$slot} !== $key;
        $profile->update([$slot => $key]);

        if ($slot === 'skin' && $changed && $key !== self::PROFILE_DEFAULTS['skin']) {
            $this->progress()->afterHangar($user, skinEquipped: true);
        }
    }
}
